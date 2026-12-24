"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { fail, formError, parseWith, succeed, type ActionState } from "@/lib/form";
import { getTenantContext, type TenantContext } from "@/lib/tenant";
import { canAccessPortal } from "@/lib/rbac";
import { assignmentSchema, examQuestionSchema, examSchema, lessonNoteSchema, resourceSchema, submissionSchema } from "@/lib/validation";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/messaging";
import { currentParentChildren, currentStudent, teacherAssignments } from "@/lib/portal-data";
import { initPayment } from "@/lib/payments";
import { deleteObject, putObject, schoolKey } from "@/lib/storage";
import { redirect } from "next/navigation";

/* --------------------------------- Teacher --------------------------------- */

async function teacherCtx(slug: string): Promise<TenantContext> {
  const ctx = await getTenantContext(slug);
  if (!ctx?.user) throw new Error("Please sign in again.");
  if (!canAccessPortal(ctx.roles, "teacher") && !canAccessPortal(ctx.roles, "admin")) throw new Error("Teacher access required.");
  return ctx;
}

/** Teacher can manage an arm if they teach any subject there, are its form teacher, or are an admin. */
async function teacherCanAccessArm(ctx: TenantContext, armId: string): Promise<boolean> {
  if (canAccessPortal(ctx.roles, "admin")) return true;
  const { staff, classSubjects, formArms } = await teacherAssignments(ctx);
  if (!staff) return false;
  return classSubjects.some((cs) => cs.armId === armId) || formArms.some((a) => a.id === armId);
}

export async function createAssignmentAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await teacherCtx(String(fd.get("slug") ?? ""));
    if (!ctx.can("assignments:manage")) return fail("You do not have permission to create assignments.");
    const parsed = parseWith(assignmentSchema, {
      armId: fd.get("armId"),
      subjectId: fd.get("subjectId"),
      title: fd.get("title") ?? "",
      description: fd.get("description") ?? "",
      dueAt: fd.get("dueAt"),
      maxScore: fd.get("maxScore") || 20,
      assignmentType: fd.get("assignmentType") ?? "written",
      allowResubmission: fd.get("allowResubmission") === "on",
      latePenaltyPercent: fd.get("latePenaltyPercent") || 0,
      visibility: fd.get("visibility") ?? "draft",
    });
    if (!parsed.ok) return parsed.state;
    const d = parsed.data;
    const due = new Date(d.dueAt);
    if (Number.isNaN(due.getTime())) return fail("Enter a valid due date.", { dueAt: "Invalid date." });
    if (!(await teacherCanAccessArm(ctx, d.armId))) return fail("You are not assigned to this class arm.");
    const { staff } = await teacherAssignments(ctx);
    const db = await getDb();
    const subject = (await db.select().from(s.subjects).where(and(eq(s.subjects.id, d.subjectId), eq(s.subjects.schoolId, ctx.school.id))).limit(1))[0];
    if (!subject) return fail("Subject not found.");
    const attachmentKey = d.assignmentType === "upload" ? crypto.randomUUID() : undefined;
    await db.insert(s.assignments).values({
      id: crypto.randomUUID(),
      schoolId: ctx.school.id,
      armId: d.armId,
      subjectId: d.subjectId,
      teacherId: staff?.id ?? ctx.user!.id,
      title: d.title,
      description: d.description ?? "",
      dueAt: due,
      maxScore: d.maxScore ?? 20,
      assignmentType: d.assignmentType,
      allowResubmission: d.allowResubmission,
      latePenaltyPercent: d.latePenaltyPercent,
      visibility: d.visibility,
      attachmentKey,
    });
    // Notify students in the arm.
    const students = await db.select({ userId: s.students.userId }).from(s.students).where(and(eq(s.students.schoolId, ctx.school.id), eq(s.students.armId, d.armId), eq(s.students.status, "active")));
    for (const st of students) {
      if (!st.userId) continue;
      await notify(db, { schoolId: ctx.school.id, userId: st.userId, title: `New assignment: ${d.title}`, body: `${subject.name} · due ${due.toISOString().slice(0, 10)}`, type: "assignment", link: `/s/${ctx.school.slug}/student/assignments` });
    }
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user!.id, actorRole: ctx.activeRole ?? "", action: "assignment.created", resourceType: "assignment" });
    revalidatePath(`/s/${ctx.school.slug}/teacher/assignments`);
    revalidatePath(`/s/${ctx.school.slug}/student/assignments`);
    return succeed("Assignment published to students.");
  } catch (err) {
    return formError(err);
  }
}

export async function gradeSubmissionAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await teacherCtx(String(fd.get("slug") ?? ""));
    if (!ctx.can("assignments:manage")) return fail("You do not have permission to grade submissions.");
    const submissionId = String(fd.get("submissionId") ?? "");
    const score = Number(fd.get("score"));
    const feedback = String(fd.get("feedback") ?? "").slice(0, 1000);
    if (!Number.isFinite(score) || score < 0) return fail("Enter a valid score.");
    const db = await getDb();
    const sub = (await db.select().from(s.assignmentSubmissions).where(and(eq(s.assignmentSubmissions.id, submissionId), eq(s.assignmentSubmissions.schoolId, ctx.school.id))).limit(1))[0];
    if (!sub) return fail("Submission not found.");
    const assignment = (await db.select().from(s.assignments).where(eq(s.assignments.id, sub.assignmentId)).limit(1))[0];
    if (!assignment) return fail("Assignment not found.");
    if (!(await teacherCanAccessArm(ctx, assignment.armId))) return fail("You are not allowed to grade this class.");
    if (score > assignment.maxScore) return fail(`Score cannot exceed the maximum of ${assignment.maxScore}.`);
    await db.update(s.assignmentSubmissions).set({ score: Math.round(score), feedback, gradedBy: ctx.user!.id, gradedAt: new Date() }).where(eq(s.assignmentSubmissions.id, sub.id));
    const st = (await db.select().from(s.students).where(eq(s.students.id, sub.studentId)).limit(1))[0];
    if (st?.userId) await notify(db, { schoolId: ctx.school.id, userId: st.userId, title: `Assignment graded: ${assignment.title}`, body: `You scored ${Math.round(score)}/${assignment.maxScore}.${feedback ? ` Teacher: ${feedback.slice(0, 140)}` : ""}`, type: "assignment", link: `/s/${ctx.school.slug}/student/assignments` });
    revalidatePath(`/s/${ctx.school.slug}/teacher/assignments`);
    return succeed("Submission graded.");
  } catch (err) {
    return formError(err);
  }
}

export async function saveLessonNoteAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await teacherCtx(String(fd.get("slug") ?? ""));
    if (!ctx.can("lesson_notes:manage")) return fail("You do not have permission to write lesson notes.");
    const parsed = parseWith(lessonNoteSchema, {
      armId: fd.get("armId"),
      subjectId: fd.get("subjectId"),
      week: fd.get("week"),
      title: fd.get("title"),
      content: fd.get("content"),
      status: fd.get("status") || "draft",
    });
    if (!parsed.ok) return parsed.state;
    const d = parsed.data;
    if (!(await teacherCanAccessArm(ctx, d.armId))) return fail("You are not assigned to this class arm.");
    const { staff } = await teacherAssignments(ctx);
    const db = await getDb();
    await db.insert(s.lessonNotes).values({
      id: crypto.randomUUID(),
      schoolId: ctx.school.id,
      teacherId: staff?.id ?? ctx.user!.id,
      armId: d.armId,
      subjectId: d.subjectId,
      week: d.week,
      title: d.title,
      content: d.content,
      status: d.status ?? "draft",
    });
    revalidatePath(`/s/${ctx.school.slug}/teacher/lesson-notes`);
    return succeed(d.status === "submitted" ? "Lesson note submitted." : "Lesson note saved as draft.");
  } catch (err) {
    return formError(err);
  }
}

export async function setLessonNoteStatusAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await teacherCtx(String(fd.get("slug") ?? ""));
    if (!ctx.can("lesson_notes:manage")) return fail("Not allowed.");
    const id = String(fd.get("id") ?? "");
    const raw = String(fd.get("status") ?? "");
    if (!["draft", "submitted", "approved"].includes(raw)) return fail("Invalid status.");
    const status = raw as "draft" | "submitted" | "approved";
    const db = await getDb();
    await db.update(s.lessonNotes).set({ status, updatedAt: new Date() }).where(and(eq(s.lessonNotes.id, id), eq(s.lessonNotes.schoolId, ctx.school.id)));
    revalidatePath(`/s/${ctx.school.slug}/teacher/lesson-notes`);
    return succeed("Lesson note status updated.");
  } catch (err) {
    return formError(err);
  }
}

export async function createExamAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await teacherCtx(String(fd.get("slug") ?? ""));
    if (!ctx.can("exams:manage")) return fail("You do not have permission to create exams.");
    const parsed = parseWith(examSchema, {
      armId: fd.get("armId"),
      subjectId: fd.get("subjectId"),
      title: fd.get("title"),
      description: fd.get("description") ?? "",
      durationMinutes: fd.get("durationMinutes") || 30,
      shuffle: fd.get("shuffle") === "on",
      status: fd.get("status") || "draft",
    });
    if (!parsed.ok) return parsed.state;
    const d = parsed.data;
    if (!(await teacherCanAccessArm(ctx, d.armId))) return fail("You are not assigned to this class arm.");
    const db = await getDb();
    await db.insert(s.exams).values({
      id: crypto.randomUUID(),
      schoolId: ctx.school.id,
      armId: d.armId,
      subjectId: d.subjectId,
      title: d.title,
      description: d.description ?? "",
      durationMinutes: d.durationMinutes ?? 30,
      opensAt: new Date(),
      closesAt: new Date(Date.now() + 30 * 86400000),
      shuffle: d.shuffle ?? true,
      status: d.status ?? "draft",
      createdBy: ctx.user!.id,
    });
    revalidatePath(`/s/${ctx.school.slug}/teacher/cbt`);
    revalidatePath(`/s/${ctx.school.slug}/student/cbt`);
    return succeed("CBT exam created. Add questions, then publish it.");
  } catch (err) {
    return formError(err);
  }
}

export async function addExamQuestionAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await teacherCtx(String(fd.get("slug") ?? ""));
    if (!ctx.can("exams:manage")) return fail("Not allowed.");
    const parsed = parseWith(examQuestionSchema, {
      examId: fd.get("examId"),
      type: fd.get("type"),
      prompt: fd.get("prompt"),
      optionA: fd.get("optionA") ?? "",
      optionB: fd.get("optionB") ?? "",
      optionC: fd.get("optionC") ?? "",
      optionD: fd.get("optionD") ?? "",
      optionE: fd.get("optionE") ?? "",
      answer: fd.get("answer"),
      marks: fd.get("marks") || 1,
      difficulty: fd.get("difficulty") || "easy",
      topic: fd.get("topic") ?? "",
      explanation: fd.get("explanation") ?? "",
      image_url: fd.get("image_url") ?? "",
    });
    if (!parsed.ok) return parsed.state;
    const d = parsed.data;
    const db = await getDb();
    const exam = (await db.select().from(s.exams).where(and(eq(s.exams.id, d.examId), eq(s.exams.schoolId, ctx.school.id))).limit(1))[0];
    if (!exam) return fail("Exam not found.");
    if (!(await teacherCanAccessArm(ctx, exam.armId))) return fail("Not allowed for this class.");
    const options: string[] = [];
    ;[d.optionA, d.optionB, d.optionC, d.optionD, d.optionE].forEach((o) => o && options.push(o.trim()));
    let answer = d.answer.trim();
    if (d.type === "mcq") {
      const idx = ["A", "B", "C", "D", "E"].indexOf(answer.toUpperCase());
      if (idx < 0 || !options[idx]) return fail("For MCQ, the answer must be A, B, C, D or E (and that option must be filled).", { answer: "Enter A, B, C, D or E." });
      answer = options[idx];
    } else if (d.type === "true_false") {
      answer = /^t/i.test(answer) ? "True" : "False";
    }
    const count = Number((await db.select({ n: sql<number>`count(*)` }).from(s.examQuestions).where(eq(s.examQuestions.examId, exam.id)))[0]?.n ?? 0);
    await db.insert(s.examQuestions).values({
      id: crypto.randomUUID(),
      schoolId: ctx.school.id,
      examId: exam.id,
      type: d.type,
      prompt: d.prompt,
      optionsJson: options,
      answer,
      marks: d.marks ?? 1,
      difficulty: d.difficulty ?? "easy",
      topic: d.topic ?? "",
      explanation: d.explanation ?? "",
      imageUrl: d.image_url ?? "",
      sortOrder: count,
    });
    revalidatePath(`/s/${ctx.school.slug}/teacher/cbt`);
    return succeed("Question added.");
  } catch (err) {
    return formError(err);
  }
}

export async function setExamStatusAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await teacherCtx(String(fd.get("slug") ?? ""));
    if (!ctx.can("exams:manage")) return fail("Not allowed.");
    const id = String(fd.get("id") ?? "");
    const raw = String(fd.get("status") ?? "");
    if (!["draft", "published", "closed"].includes(raw)) return fail("Invalid status.");
    const status = raw as "draft" | "published" | "closed";
    const db = await getDb();
    const exam = (await db.select().from(s.exams).where(and(eq(s.exams.id, id), eq(s.exams.schoolId, ctx.school.id))).limit(1))[0];
    if (!exam) return fail("Exam not found.");
    if (status === "published") {
      const qCount = Number((await db.select({ n: sql<number>`count(*)` }).from(s.examQuestions).where(eq(s.examQuestions.examId, exam.id)))[0]?.n ?? 0);
      if (!qCount) return fail("Add at least one question before publishing.");
    }
    await db.update(s.exams).set({ status, updatedAt: new Date() }).where(eq(s.exams.id, exam.id));
    if (status === "published") {
      const students = await db.select({ userId: s.students.userId }).from(s.students).where(and(eq(s.students.schoolId, ctx.school.id), eq(s.students.armId, exam.armId), eq(s.students.status, "active")));
      for (const st of students) {
        if (!st.userId) continue;
        await notify(db, { schoolId: ctx.school.id, userId: st.userId, title: `CBT exam open: ${exam.title}`, body: `${exam.durationMinutes} minutes · good luck!`, type: "exam", link: `/s/${ctx.school.slug}/student/cbt` });
      }
    }
    revalidatePath(`/s/${ctx.school.slug}/teacher/cbt`);
    revalidatePath(`/s/${ctx.school.slug}/student/cbt`);
    return succeed(`Exam marked ${status}.`);
  } catch (err) {
    return formError(err);
  }
}

export async function addResourceAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await teacherCtx(String(fd.get("slug") ?? ""));
    if (!ctx.can("library:manage") && !ctx.can("academics:manage")) return fail("Not allowed.");
    const parsed = parseWith(resourceSchema, { title: fd.get("title"), description: fd.get("description") ?? "", level: fd.get("level") ?? "", type: fd.get("type") || "link", url: fd.get("url") ?? "" });
    if (!parsed.ok) return parsed.state;
    const d = parsed.data;
    if (!/^https?:\/\//.test(d.url ?? "")) return fail("Enter a full URL starting with http(s)://", { url: "Must start with http(s)://" });
    const db = await getDb();
    await db.insert(s.resources).values({ id: crypto.randomUUID(), schoolId: ctx.school.id, title: d.title, description: d.description ?? "", subjectId: null, level: d.level ?? "", type: d.type ?? "link", url: d.url, uploadedBy: ctx.user!.id });
    revalidatePath(`/s/${ctx.school.slug}/admin/library`);
    return succeed("Learning resource added.");
  } catch (err) {
    return formError(err);
  }
}

/* --------------------------------- Student --------------------------------- */

export async function submitAssignmentAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getTenantContext(String(fd.get("slug") ?? ""));
    if (!ctx?.user || !canAccessPortal(ctx.roles, "student")) return fail("Student access required.");
    const student = await currentStudent(ctx);
    if (!student) return fail("Your student profile is not linked yet. Contact the school office.");
    const assignmentId = String(fd.get("assignmentId") ?? "");
    if (!assignmentId) return fail("Choose an assignment.");
    const db = await getDb();
    const assignment = (await db.select().from(s.assignments).where(and(eq(s.assignments.id, assignmentId), eq(s.assignments.schoolId, ctx.school.id))).limit(1))[0];
    if (!assignment) return fail("Assignment not found.");
    if (assignment.armId !== student.armId) return fail("This assignment is not for your class.");
    const existing = (await db.select().from(s.assignmentSubmissions).where(and(eq(s.assignmentSubmissions.assignmentId, assignmentId), eq(s.assignmentSubmissions.studentId, student.id))).limit(1))[0];
    if (existing?.score !== null && existing?.score !== undefined) return fail("This assignment has already been graded and cannot be edited.");
    const content = String(fd.get("content") ?? "");
    const rawFiles = [...fd.getAll("files"), ...fd.getAll("file")];
    const files = rawFiles.filter((v): v is File => v instanceof File && v.size > 0);
    const maxFiles = 10;
    const maxFileSize = 20 * 1024 * 1024; // 20 MB each
    const allowedTypes = ["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/vnd.ms-excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/vnd.ms-powerpoint", "application/vnd.openxmlformats-officedocument.presentationml.presentation", "text/csv", "text/plain", "image/jpeg", "image/png"];
    const allowedExt = /\.(pdf|doc|docx|xls|xlsx|ppt|pptx|csv|txt|jpg|jpeg|png)$/i;
    // Upload assignments store 1–10 validated files in R2/local storage.
    if (assignment.assignmentType === "upload") {
      if (!files.length) return fail("Choose at least one file to upload.", { files: "File is required." });
      if (files.length > maxFiles) return fail(`You can upload up to ${maxFiles} files per submission.`, { files: `Maximum ${maxFiles} files.` });
      for (const file of files) {
        if (file.size > maxFileSize) return fail(`"${file.name}" is too large. Maximum size is 20 MB per file.`, { files: "File too large" });
        if (!allowedTypes.includes(file.type) || !allowedExt.test(file.name)) {
          return fail(`Invalid file type for "${file.name}". Allowed: PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, CSV, TXT, JPG, PNG.`, { files: "Invalid file type" });
        }
      }
      const uploaded: { key: string; name: string; type: string; size: number }[] = [];
      for (const file of files) {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-160);
        const fileKey = schoolKey(ctx.school.id, "assignments", assignment.id, student.id, `${crypto.randomUUID()}-${safeName}`);
        await putObject(fileKey, new Uint8Array(await file.arrayBuffer()), file.type || "application/octet-stream");
        uploaded.push({ key: fileKey, name: file.name, type: file.type || "application/octet-stream", size: file.size });
      }
      // Remove files replaced during a resubmission.
      const previous = existing?.filesJson?.length
        ? existing.filesJson
        : existing?.fileKey
          ? [{ key: existing.fileKey, name: existing.fileName ?? "file" }]
          : [];
      const currentKeys = new Set(uploaded.map((f) => f.key));
      for (const old of previous) {
        if (old.key && !currentKeys.has(old.key)) await deleteObject(old.key).catch(() => {});
      }
      const first = uploaded[0];
      if (existing) {
        await db.update(s.assignmentSubmissions).set({ filesJson: uploaded, fileKey: first.key, fileName: first.name, submittedAt: new Date() }).where(eq(s.assignmentSubmissions.id, existing.id));
      } else {
        await db.insert(s.assignmentSubmissions).values({ id: crypto.randomUUID(), schoolId: ctx.school.id, assignmentId: assignment.id, studentId: student.id, filesJson: uploaded, fileKey: first.key, fileName: first.name, content: "", submittedAt: new Date() });
      }
      await audit({ schoolId: ctx.school.id, actorUserId: ctx.user.id, actorRole: ctx.activeRole ?? "", action: "assignment.submitted", resourceType: "assignment", resourceId: assignment.id });
      revalidatePath(`/s/${ctx.school.slug}/student/assignments`);
      revalidatePath(`/s/${ctx.school.slug}/teacher/assignments`);
      return succeed(uploaded.length === 1 ? `File "${first.name}" submitted successfully.` : `${uploaded.length} files submitted successfully.`);
    } else {
      // Text submission (written or cbt type)
      if (!content.trim()) return fail("Write your answer before submitting.", { content: "Answer is required." });
      if (existing) {
        await db.update(s.assignmentSubmissions).set({ content, submittedAt: new Date() }).where(eq(s.assignmentSubmissions.id, existing.id));
      } else {
        await db.insert(s.assignmentSubmissions).values({ id: crypto.randomUUID(), schoolId: ctx.school.id, assignmentId: assignment.id, studentId: student.id, content, submittedAt: new Date() });
      }
      await audit({ schoolId: ctx.school.id, actorUserId: ctx.user.id, actorRole: ctx.activeRole ?? "", action: "assignment.submitted", resourceType: "assignment", resourceId: assignment.id });
      revalidatePath(`/s/${ctx.school.slug}/student/assignments`);
      revalidatePath(`/s/${ctx.school.slug}/teacher/assignments`);
      return succeed(existing ? "Submission updated." : "Assignment submitted successfully.");
    }
  } catch (err) {
    return formError(err);
  }
}

export async function submitExamAttemptAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getTenantContext(String(fd.get("slug") ?? ""));
    if (!ctx?.user || !canAccessPortal(ctx.roles, "student")) return fail("Student access required.");
    const student = await currentStudent(ctx);
    if (!student) return fail("Your student profile is not linked yet.");
    const examId = String(fd.get("examId") ?? "");
    const db = await getDb();
    const exam = (await db.select().from(s.exams).where(and(eq(s.exams.id, examId), eq(s.exams.schoolId, ctx.school.id))).limit(1))[0];
    if (!exam) return fail("Exam not found.");
    if (exam.status !== "published") return fail("This exam is not open.");
    if (exam.armId !== student.armId) return fail("This exam is not for your class.");
    const existing = (await db.select().from(s.examAttempts).where(and(eq(s.examAttempts.examId, exam.id), eq(s.examAttempts.studentId, student.id))).limit(1))[0];
    if (existing && existing.status === "submitted") return fail("You have already submitted this exam.");
    const questions = await db.select().from(s.examQuestions).where(eq(s.examQuestions.examId, exam.id)).orderBy(s.examQuestions.sortOrder);
    let score = 0;
    let totalMarks = 0;
    const answers: Record<string, string> = {};
    for (const q of questions) {
      totalMarks += q.marks;
      const given = String(fd.get(`q_${q.id}`) ?? "").trim();
      answers[q.id] = given;
      if (!given) continue;
      let isCorrect = false;
      if (q.type === "mcq" || q.type === "true_false") {
        const correct = q.answer.trim().toLowerCase();
        const givenLower = given.toLowerCase();
        if (q.type === "mcq") {
          isCorrect = givenLower === correct;
        } else if (q.type === "true_false") {
          isCorrect = /^t/.test(givenLower) === /^t/.test(correct);
        }
      } else if (q.type === "short" || q.type === "fill_blank") {
        const norm = (v: string) => v.trim().toLowerCase().replace(/\s+/g, " ");
        isCorrect = norm(given) === norm(q.answer);
      } else if (q.type === "essay") {
        // Essay answers are manually reviewed by the teacher.
        isCorrect = false;
      }
      if (isCorrect) score += q.marks;
    }
    const now = new Date();
    const tabSwitchCount = (existing && existing.tabSwitchCount !== undefined) ? existing.tabSwitchCount : 0;
    if (existing) {
      await db.update(s.examAttempts).set({ answersJson: answers, score, totalMarks, submittedAt: now, tabSwitchCount: tabSwitchCount + 1, status: "submitted" }).where(eq(s.examAttempts.id, existing.id));
    } else {
      await db.insert(s.examAttempts).values({ id: crypto.randomUUID(), schoolId: ctx.school.id, examId: exam.id, studentId: student.id, startedAt: now, submittedAt: now, answersJson: answers, score, totalMarks, tabSwitchCount: 1, status: "submitted" });
    }
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user.id, actorRole: ctx.activeRole ?? "", action: "exam.submitted", resourceType: "exam", resourceId: exam.id, metadata: { score, totalMarks, tabSwitchCount: tabSwitchCount + 1 } });
    revalidatePath(`/s/${ctx.school.slug}/student/cbt`);
    revalidatePath(`/s/${ctx.school.slug}/teacher/cbt`);
    return succeed(`Exam submitted — you scored ${score}/${totalMarks}.`);
  } catch (err) {
    return formError(err);
  }
}

/* ---------------------------------- Resume Exam Action ---------------------------------- */

/** Autosave an in-progress exam attempt (called by the student CBT runner). */
export async function saveExamProgressAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getTenantContext(String(fd.get("slug") ?? ""));
    if (!ctx?.user || !canAccessPortal(ctx.roles, "student")) return fail("Student access required.");
    const student = await currentStudent(ctx);
    if (!student) return fail("Your student profile is not linked yet.");
    const examId = String(fd.get("examId") ?? "");
    const db = await getDb();
    const exam = (await db.select().from(s.exams).where(and(eq(s.exams.id, examId), eq(s.exams.schoolId, ctx.school.id))).limit(1))[0];
    if (!exam) return fail("Exam not found.");
    if (exam.status !== "published") return fail("This exam is not open.");
    if (exam.armId !== student.armId) return fail("This exam is not for your class.");
    const existing = (await db.select().from(s.examAttempts).where(and(eq(s.examAttempts.examId, exam.id), eq(s.examAttempts.studentId, student.id))).limit(1))[0];
    if (existing && existing.status !== "in_progress") return fail("This exam has already been submitted.");
    const questions = await db.select().from(s.examQuestions).where(eq(s.examQuestions.examId, exam.id));
    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(String(fd.get("answers") ?? "{}")) as Record<string, unknown>;
    } catch {
      parsed = {};
    }
    const answers: Record<string, string> = {};
    for (const q of questions) {
      const value = parsed[q.id];
      if (value !== undefined && value !== null) answers[q.id] = String(value).slice(0, 10000);
    }
    const totalMarks = questions.reduce((sum, q) => sum + q.marks, 0);
    if (existing) {
      await db.update(s.examAttempts).set({ answersJson: answers, totalMarks }).where(eq(s.examAttempts.id, existing.id));
    } else {
      await db.insert(s.examAttempts).values({
        id: crypto.randomUUID(),
        schoolId: ctx.school.id,
        examId: exam.id,
        studentId: student.id,
        startedAt: new Date(),
        answersJson: answers,
        totalMarks,
        score: null,
        tabSwitchCount: 0,
        status: "in_progress",
      });
    }
    return succeed("Progress saved.");
  } catch (err) {
    return formError(err);
  }
}

export async function resumeExamAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getTenantContext(String(fd.get("slug") ?? ""));
    if (!ctx?.user || !canAccessPortal(ctx.roles, "student")) return fail("Student access required.");
    const student = await currentStudent(ctx);
    if (!student) return fail("Your student profile is not linked yet.");
    const examId = String(fd.get("examId") ?? "");
    const db = await getDb();
    const exam = (await db.select().from(s.exams).where(and(eq(s.exams.id, examId), eq(s.exams.schoolId, ctx.school.id))).limit(1))[0];
    if (!exam) return fail("Exam not found.");
    if (exam.status !== "published") return fail("This exam is not open.");
    if (exam.armId !== student.armId) return fail("This exam is not for your class.");
    const existing = (await db.select().from(s.examAttempts).where(and(eq(s.examAttempts.examId, exam.id), eq(s.examAttempts.studentId, student.id))).limit(1))[0];
    if (!existing || existing.status !== "in_progress") return fail("No active exam attempt found to resume.");
    redirect(`/s/${ctx.school.slug}/student/cbt?resume=${existing.id}`);
  } catch (err) {
    return formError(err);
  }
}

/* ---------------------------------- Parent ---------------------------------- */

export async function payInvoiceAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const slug = String(fd.get("slug") ?? "");
    const ctx = await getTenantContext(slug);
    if (!ctx?.user || !canAccessPortal(ctx.roles, "parent")) return fail("Parent access required.");
    const invoiceId = String(fd.get("invoiceId") ?? "");
    const amountRaw = Number(fd.get("amount"));
    const children = await currentParentChildren(ctx);
    const allowedStudentIds = new Set(children.map((c) => c.student.id));
    const db = await getDb();
    const inv = (await db.select().from(s.invoices).where(and(eq(s.invoices.id, invoiceId), eq(s.invoices.schoolId, ctx.school.id))).limit(1))[0];
    if (!inv || !allowedStudentIds.has(inv.studentId)) return fail("Invoice not found.");
    const outstanding = inv.total - inv.amountPaid;
    if (outstanding <= 0) return fail("This invoice is already fully paid.");
    const amount = Number.isFinite(amountRaw) && amountRaw > 0 ? Math.round(amountRaw) : outstanding;
    if (amount > outstanding) return fail(`Amount cannot exceed the outstanding balance of ₦${outstanding.toLocaleString()}.`, { amount: "Too high" });
    if (amount < 1) return fail("Enter a valid amount.");
    const reference = `PAY-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const provider = (process.env.NEXT_PUBLIC_PAYMENT_PROVIDER as "mock" | "paystack" | "flutterwave" | undefined) || (process.env.PAYSTACK_SECRET_KEY ? "paystack" : process.env.FLUTTERWAVE_SECRET_KEY ? "flutterwave" : "mock");
    const method = provider === "paystack" ? "paystack" : provider === "flutterwave" ? "flutterwave" : "card";
    await db.insert(s.payments).values({
      id: crypto.randomUUID(),
      schoolId: ctx.school.id,
      invoiceId: inv.id,
      studentId: inv.studentId,
      amount,
      method,
      reference,
      status: "pending",
      notes: "Online checkout started from parent portal",
    });
    const base = (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
    const init = await initPayment({
      provider,
      amount,
      email: ctx.user.email,
      reference,
      callbackUrl: `${base}/api/payments/callback`,
      metadata: { schoolId: ctx.school.id, invoiceId: inv.id, slug },
    });
    if (!init.ok || !init.authorizationUrl) {
      await db.update(s.payments).set({ status: "failed" }).where(eq(s.payments.reference, reference));
      return fail(init.error ?? "Could not start payment. Please try again.");
    }
    await db.update(s.payments).set({ providerRef: init.provider }).where(eq(s.payments.reference, reference));
    return succeed("Redirecting you to secure checkout…", init.authorizationUrl);
  } catch (err) {
    return formError(err);
  }
}
