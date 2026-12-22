"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { fail, formError, parseWith, succeed, type ActionState } from "@/lib/form";
import { assertPermission, getTenantContext } from "@/lib/tenant";
import { canAccessPortal } from "@/lib/rbac";
import { canTransitionResult, computeScore, gradeForScore, RESULT_STATUS_LABELS } from "@/lib/grading";
import { gradingForLevel, type LevelKey } from "@/lib/levels";
import { pinBatchSchema, remarkSchema, resultActionSchema } from "@/lib/validation";
import { normalizeWeights } from "@/lib/grading";
import { audit } from "@/lib/audit";
import { randomDigits } from "@/lib/utils";
import { notify } from "@/lib/messaging";

async function staffForUser(schoolId: string, userId: string) {
  const db = await getDb();
  return (await db.select().from(s.staff).where(and(eq(s.staff.schoolId, schoolId), eq(s.staff.userId, userId))).limit(1))[0] ?? null;
}

async function canEditArmSubject(ctx: Awaited<ReturnType<typeof getTenantContext>>, armId: string, subjectId: string) {
  if (!ctx?.user) return false;
  if (ctx.can("academics:manage")) return true;
  if (!ctx.can("results:enter")) return false;
  const staff = await staffForUser(ctx.school.id, ctx.user.id);
  if (!staff) return false;
  const db = await getDb();
  const link = (
    await db
      .select()
      .from(s.classSubjects)
      .where(and(eq(s.classSubjects.schoolId, ctx.school.id), eq(s.classSubjects.armId, armId), eq(s.classSubjects.subjectId, subjectId), eq(s.classSubjects.teacherId, staff.id)))
      .limit(1)
  )[0];
  if (link) return true;
  // Form teachers may also enter scores for their arm.
  const arm = (await db.select().from(s.arms).where(and(eq(s.arms.id, armId), eq(s.arms.schoolId, ctx.school.id))).limit(1))[0];
  return Boolean(arm && arm.formTeacherId === staff.id);
}

/* ------------------------------- Score entry ------------------------------- */

export async function saveScoresAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const slug = String(fd.get("slug") ?? "");
    const ctx = await getTenantContext(slug);
    if (!ctx?.user) return fail("Please sign in again.");
    const termId = String(fd.get("termId") ?? "");
    const armId = String(fd.get("armId") ?? "");
    const subjectId = String(fd.get("subjectId") ?? "");
    if (!termId || !armId || !subjectId) return fail("Choose a term, class arm and subject.");
    if (!(await canEditArmSubject(ctx, armId, subjectId))) return fail("You are not assigned to teach this subject in this arm.");

    const db = await getDb();
    const [term, arm, subject] = await Promise.all([
      db.select().from(s.terms).where(and(eq(s.terms.id, termId), eq(s.terms.schoolId, ctx.school.id))).limit(1).then((r) => r[0]),
      db.select().from(s.arms).where(and(eq(s.arms.id, armId), eq(s.arms.schoolId, ctx.school.id))).limit(1).then((r) => r[0]),
      db.select().from(s.subjects).where(and(eq(s.subjects.id, subjectId), eq(s.subjects.schoolId, ctx.school.id))).limit(1).then((r) => r[0]),
    ]);
    if (!term || !arm || !subject) return fail("Term, arm or subject not found.");
    const cls = (await db.select().from(s.classes).where(eq(s.classes.id, arm.classId)).limit(1))[0];
    const level = (cls?.level ?? subject.level) as LevelKey;
    const mode = gradingForLevel(level);
    const weights = normalizeWeights(ctx.school.weightsJson);

    // Gather remark status per student so the UI can show lock indicators.
    const remarkRows = await db.select().from(s.resultRemarks).where(and(eq(s.resultRemarks.schoolId, ctx.school.id), eq(s.resultRemarks.termId, termId), eq(s.resultRemarks.armId, armId)));
    const remarkByStudent = new Map(remarkRows.map((r) => [r.studentId, r.status]));

    const students = await db.select().from(s.students).where(and(eq(s.students.schoolId, ctx.school.id), eq(s.students.armId, armId), eq(s.students.status, "active")));
    let saved = 0;
    const rowErrors: Record<string, string[]> = {};
    for (const st of students) {
      const errorsForStudent: string[] = [];
      // If the sheet is published/withheld, allow edit but flag it; do not silently skip.
      const isLocked = remarkByStudent.get(st.id) === "published" || remarkByStudent.get(st.id) === "withheld";
      if (isLocked) {
        errorsForStudent.push("This result sheet is published or withheld and can only be edited with admin unlock.");
      }
      const raw1 = fd.get(`ca1_${st.id}`);
      const raw2 = fd.get(`ca2_${st.id}`);
      const raw3 = fd.get(`exam_${st.id}`);
      const parse = (v: FormDataEntryValue | null) => {
        if (v === null || String(v).trim() === "") return null;
        const n = Number(v);
        return Number.isFinite(n) ? n : NaN;
      };
      const ca1 = parse(raw1);
      const ca2 = parse(raw2);
      const exam = parse(raw3);
      if ([ca1, ca2, exam].some((n) => typeof n === "number" && (Number.isNaN(n) || !Number.isInteger(n)))) {
        errorsForStudent.push("enter whole numbers only.");
      }
      let computed;
      try {
        computed = computeScore({ ca1, ca2, exam }, weights, mode);
      } catch (err) {
        errorsForStudent.push(`${err instanceof Error ? err.message : "invalid score"}`);
      }
      const allEmpty = ca1 === null && ca2 === null && exam === null;
      if (allEmpty) {
        // No scores entered; still record a draft remark if none exists.
        const hasRemark = remarkRows.some((r) => r.studentId === st.id);
        if (!hasRemark) {
          const now = new Date();
          await db.insert(s.resultRemarks).values({ id: crypto.randomUUID(), schoolId: ctx.school.id, termId, studentId: st.id, armId, status: "draft" });
        }
        saved++;
        continue;
      }
      let computed;
      try {
        computed = computeScore({ ca1, ca2, exam }, weights, mode);
      } catch (err) {
        errorsForStudent.push(`${err instanceof Error ? err.message : "invalid score"}`);
      }
      if (errorsForStudent.length === 0) {
        const grade = mode === "developmental" ? (computed.total !== null ? computed.remark || "Developing" : "") : computed.grade;
        const remark = computed.remark;
        const existing = (await db.select().from(s.assessments).where(and(eq(s.assessments.schoolId, ctx.school.id), eq(s.assessments.termId, termId), eq(s.assessments.subjectId, subjectId), eq(s.assessments.studentId, st.id))).limit(1))[0];
        if (existing) {
          await db
            .update(s.assessments)
            .set({ ca1, ca2, exam, total: computed.total, grade, remark, enteredBy: ctx.user.id, updatedAt: new Date() })
            .where(eq(s.assessments.id, existing.id));
        } else {
          await db.insert(s.assessments).values({
            id: crypto.randomUUID(),
            schoolId: ctx.school.id,
            termId,
            armId,
            subjectId,
            studentId: st.id,
            ca1,
            ca2,
            exam,
            total: computed.total,
            grade,
            remark,
            enteredBy: ctx.user.id,
          });
        }
        // Ensure a draft remark row exists for the student.
        const hasRemark = remarkRows.some((r) => r.studentId === st.id);
        if (!hasRemark) {
          const now = new Date();
          await db.insert(s.resultRemarks).values({ id: crypto.randomUUID(), schoolId: ctx.school.id, termId, studentId: st.id, armId, status: "draft" });
          remarkRows.push({ id: crypto.randomUUID(), schoolId: ctx.school.id, termId, studentId: st.id, armId, status: "draft" } as (typeof remarkRows)[number]);
          void now;
        }
        saved++;
      } else {
        rowErrors[st.id] = errorsForStudent;
      }
    }
    // Collect all error messages; never fail the whole batch because of one row.
    const allErrorMessages: string[] = [];
    for (const [stId, errs] of Object.entries(rowErrors)) {
      const student = students.find((s) => s.id === stId);
      if (student) {
        allErrorMessages.push(`${student.firstName} ${student.lastName}: ${errs.join(", ")}`);
      }
    }
    if (allErrorMessages.length > 0 && saved === 0) {
      return fail(allErrorMessages.slice(0, 5).join("; "));
    }
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user.id, actorRole: ctx.activeRole ?? "", action: "results.scores_saved", resourceType: "arm", resourceId: armId, metadata: { termId, subjectId, saved } });
    revalidatePath(`/s/${slug}/teacher/results`);
    revalidatePath(`/s/${slug}/admin/results`);
    const errorSuffix = allErrorMessages.length > 0 ? ` (${allErrorMessages.length} row${allErrorMessages.length === 1 ? "" : "s"} with errors)` : "";
    return succeed(`${saved} score row${saved === 1 ? "" : "s"} saved for ${subject.name} — ${arm.name}${errorSuffix}.`);
  } catch (err) {
    return formError(err);
  }
}

/* ------------------------------ Workflow steps ------------------------------ */

export async function resultWorkflowAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const slug = String(fd.get("slug") ?? "");
    const ctx = await getTenantContext(slug);
    if (!ctx?.user) return fail("Please sign in again.");
    if (!canAccessPortal(ctx.roles, "admin") && !canAccessPortal(ctx.roles, "teacher")) return fail("Not allowed.");
    const parsed = parseWith(resultActionSchema, {
      termId: fd.get("termId"),
      armId: fd.get("armId") ?? "",
      studentId: fd.get("studentId") ?? "",
      action: fd.get("action"),
    });
    if (!parsed.ok) return parsed.state;
    const d = parsed.data;
    const db = await getDb();
    const term = (await db.select().from(s.terms).where(and(eq(s.terms.id, d.termId), eq(s.terms.schoolId, ctx.school.id))).limit(1))[0];
    if (!term) return fail("Term not found.");

    let rows: (typeof s.resultRemarks.$inferSelect)[] = [];
    if (d.studentId) {
      rows = await db.select().from(s.resultRemarks).where(and(eq(s.resultRemarks.schoolId, ctx.school.id), eq(s.resultRemarks.termId, d.termId), eq(s.resultRemarks.studentId, d.studentId)));
      if (!rows.length && d.armId) {
        const now = new Date();
        await db.insert(s.resultRemarks).values({ id: crypto.randomUUID(), schoolId: ctx.school.id, termId: d.termId, studentId: d.studentId, armId: d.armId, status: "draft" });
        rows = await db.select().from(s.resultRemarks).where(and(eq(s.resultRemarks.schoolId, ctx.school.id), eq(s.resultRemarks.termId, d.termId), eq(s.resultRemarks.studentId, d.studentId)));
        void now;
      }
    } else if (d.armId) {
      rows = await db.select().from(s.resultRemarks).where(and(eq(s.resultRemarks.schoolId, ctx.school.id), eq(s.resultRemarks.termId, d.termId), eq(s.resultRemarks.armId, d.armId)));
    } else {
      rows = await db.select().from(s.resultRemarks).where(and(eq(s.resultRemarks.schoolId, ctx.school.id), eq(s.resultRemarks.termId, d.termId)));
    }
    if (!rows.length) return fail("No result sheets exist for this selection yet. Enter scores first.");

    const targetByAction: Record<string, "submitted" | "approved" | "published" | "withheld" | "draft"> = { submit: "submitted", approve: "approved", publish: "published", withhold: "withheld", unpublish: "draft" };
    const target = targetByAction[d.action];
    if ((d.action === "approve" || d.action === "publish" || d.action === "withhold") && !ctx.can("results:approve") && !ctx.can("results:publish")) return fail("Only the principal, vice principal or school admin can approve or publish results.");
    if (d.action === "publish") assertPermission(ctx, "results:publish");
    if (d.action === "submit") {
      if (!ctx.can("results:enter") && !ctx.can("academics:manage")) return fail("You do not have permission to submit results.");
      if (d.armId) {
        const staff = await staffForUser(ctx.school.id, ctx.user.id);
        // Per-sheet validation: collect which rows can transition and which cannot.
        // Never fail the whole batch because of one locked sheet.
        void staff;
      }
    }

    const now = new Date();
    let changed = 0;
    let skipped = 0;
    for (const r of rows) {
      if (r.status === target) continue;
      if (!canTransitionResult(r.status, target)) {
        skipped++;
        continue;
      }
      await db
        .update(s.resultRemarks)
        .set({
          status: target,
          ...(target === "published" ? { publishedAt: now, publishedBy: ctx.user.id } : {}),
          updatedAt: now,
        })
        .where(eq(s.resultRemarks.id, r.id));
      changed++;
      if (target === "published") {
        const st = (await db.select().from(s.students).where(eq(s.students.id, r.studentId)).limit(1))[0];
        if (st?.userId) {
          await notify(db, {
            schoolId: ctx.school.id,
            userId: st.userId,
            title: `${term.name} results published`,
            body: `Your ${term.name} terminal report is now available in your student portal.`,
            type: "result",
            link: `/s/${slug}/student/results`,
          });
        }
        const gs = await db.select().from(s.studentGuardians).where(eq(s.studentGuardians.studentId, r.studentId));
        if (gs.length) {
          const guardianIds = gs.map((g) => g.guardianId);
          const guardians = await db.select().from(s.guardians).where(inArray(s.guardians.id, guardianIds));
          for (const g of guardians) {
            if (!g.userId) continue;
            await notify(db, {
              schoolId: ctx.school.id,
              userId: g.userId,
              title: `${term.name} report card ready`,
              body: `${st ? `${st.firstName} ${st.lastName}'s` : "Your child's"} ${term.name} result has been published.`,
              type: "result",
              link: `/s/${slug}/parent/results`,
            });
          }
        }
      }
    }
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user.id, actorRole: ctx.activeRole ?? "", action: `results.${d.action}`, resourceType: "term", resourceId: d.termId, metadata: { armId: d.armId, studentId: d.studentId, changed, skipped } });
    revalidatePath(`/s/${slug}/admin/results`);
    revalidatePath(`/s/${slug}/teacher/results`);
    revalidatePath(`/s/${slug}/student/results`);
    revalidatePath(`/s/${slug}/parent/results`);
    return succeed(`${changed} result sheet${changed === 1 ? "" : "s"} moved to “${RESULT_STATUS_LABELS[target as keyof typeof RESULT_STATUS_LABELS] ?? target}”.${skipped ? ` ${skipped} skipped (invalid state transition).` : ""}`);
  } catch (err) {
    return formError(err);
  }
}

/* ----------------------------- Comments & pins ----------------------------- */

export async function saveRemarkAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const slug = String(fd.get("slug") ?? "");
    const ctx = await getTenantContext(slug);
    if (!ctx?.user) return fail("Please sign in again.");
    if (!ctx.can("results:enter") && !ctx.can("academics:manage")) return fail("You do not have permission to edit remarks.");
    const parsed = parseWith(remarkSchema, {
      termId: fd.get("termId"),
      studentId: fd.get("studentId"),
      teacherComment: fd.get("teacherComment") ?? "",
      principalComment: fd.get("principalComment") ?? "",
      attendancePresent: fd.get("attendancePresent") || 0,
      attendanceTotal: fd.get("attendanceTotal") || 0,
      status: fd.get("status") || undefined,
    });
    if (!parsed.ok) return parsed.state;
    const d = parsed.data;
    const db = await getDb();
    const student = (await db.select().from(s.students).where(and(eq(s.students.id, d.studentId), eq(s.students.schoolId, ctx.school.id))).limit(1))[0];
    if (!student) return fail("Student not found.");
    const existing = (await db.select().from(s.resultRemarks).where(and(eq(s.resultRemarks.schoolId, ctx.school.id), eq(s.resultRemarks.termId, d.termId), eq(s.resultRemarks.studentId, d.studentId))).limit(1))[0];
    if (!existing) return fail("Open the student's score sheet first to create a result row.");
    if (existing.status === "published" || existing.status === "withheld") {
      if (!ctx.can("results:approve")) return fail("This result has already been approved or published.");
    }
    const isPrincipal = ctx.can("results:approve");
    await db
      .update(s.resultRemarks)
      .set({
        teacherComment: d.teacherComment ?? "",
        // Only approvers can set the principal's comment.
        ...(isPrincipal ? { principalComment: d.principalComment ?? "" } : {}),
        attendancePresent: d.attendancePresent ?? 0,
        attendanceTotal: d.attendanceTotal ?? 0,
        updatedAt: new Date(),
      })
      .where(eq(s.resultRemarks.id, existing.id));
    revalidatePath(`/s/${slug}/admin/results`);
    revalidatePath(`/s/${slug}/teacher/results`);
    return succeed("Comments and attendance saved.");
  } catch (err) {
    return formError(err);
  }
}

export async function generatePinsAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const slug = String(fd.get("slug") ?? "");
    const ctx = await getTenantContext(slug);
    if (!ctx?.user) return fail("Please sign in again.");
    assertPermission(ctx, "results:approve");
    const parsed = parseWith(pinBatchSchema, { termId: fd.get("termId"), count: fd.get("count") || 20 });
    if (!parsed.ok) return parsed.state;
    const db = await getDb();
    const term = (await db.select().from(s.terms).where(and(eq(s.terms.id, parsed.data.termId), eq(s.terms.schoolId, ctx.school.id))).limit(1))[0];
    if (!term) return fail("Term not found.");
    const existing = await db.select({ serial: s.reportCardPins.serial }).from(s.reportCardPins).where(eq(s.reportCardPins.schoolId, ctx.school.id));
    const used = new Set(existing.map((r) => r.serial));
    const count = parsed.data.count ?? 20;
    const prefix = `${ctx.school.slug.slice(0, 3).toUpperCase()}-${new Date().getFullYear()}-`;
    const rows: (typeof s.reportCardPins.$inferInsert)[] = [];
    let guard = 0;
    while (rows.length < count && guard < count * 20) {
      guard++;
      const serial = `${prefix}${randomDigits(5)}`;
      if (used.has(serial)) continue;
      used.add(serial);
      rows.push({ id: crypto.randomUUID(), schoolId: ctx.school.id, termId: term.id, serial, pin: randomDigits(6), status: "unused" });
    }
    if (rows.length < count) {
      return fail(`Only ${rows.length} of ${count} requested pins could be generated. Some serials may already exist for this term.`);
    }
    await db.insert(s.reportCardPins).values(rows);
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user.id, actorRole: ctx.activeRole ?? "", action: "results.pins_generated", resourceType: "term", resourceId: term.id, metadata: { count: rows.length } });
    revalidatePath(`/s/${slug}/admin/results`);
    return succeed(`${rows.length} result checker cards generated for ${term.name}.`);
  } catch (err) {
    return formError(err);
  }
}

/** Used by teacher/admin score pages to compute the grade preview (pure helper, async to satisfy action module rules). */
export async function previewGrade(schoolId: string, level: LevelKey, score: number) {
  const db = await getDb();
  const school = (await db.select().from(s.schools).where(eq(s.schools.id, schoolId)).limit(1))[0];
  const w = normalizeWeights(school?.weightsJson);
  const mode = gradingForLevel(level);
  void w;
  return gradeForScore(score, mode);
}
