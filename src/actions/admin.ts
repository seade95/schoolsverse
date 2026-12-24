"use server";

import { and, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { fail, formError, parseWith, succeed, type ActionState } from "@/lib/form";
import { assertPermission, getTenantContext, type TenantContext } from "@/lib/tenant";
import { canAccessPortal } from "@/lib/rbac";
import {
  applicationDecisionSchema,
  armSchema,
  attendanceSchema,
  classSchema,
  classSubjectSchema,
  subjectSchema,
  timetableSlotSchema,
  studentSchema,
  staffSchema,
} from "@/lib/validation";
import { nextAdmissionNumber } from "@/lib/admission";
import { createStaffRecord, linkGuardian } from "@/lib/portal-data";
import { audit } from "@/lib/audit";
import { notify, sendEmail, emailLayout, absoluteUrl } from "@/lib/messaging";

async function adminCtx(slug: string): Promise<TenantContext> {
  const ctx = await getTenantContext(slug);
  if (!ctx) throw new Error("School not found.");
  if (!ctx.user) throw new Error("User not authenticated.");
  const allowed = canAccessPortal(ctx.roles, "admin") || canAccessPortal(ctx.roles, "registrar") || canAccessPortal(ctx.roles, "bursar");
  if (!allowed) throw new Error("You do not have access to this portal.");
  return ctx;
}

function revalidateAdmin(slug: string, path = "") {
  revalidatePath(`/s/${slug}/admin${path}`);
}

/* --------------------------------- Students --------------------------------- */

export async function createStudentAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await adminCtx(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "students:manage");
    const parsed = parseWith(studentSchema, {
      firstName: fd.get("firstName"),
      middleName: fd.get("middleName") ?? "",
      lastName: fd.get("lastName"),
      gender: fd.get("gender"),
      dateOfBirth: fd.get("dateOfBirth"),
      level: fd.get("level"),
      classId: fd.get("classId") ?? "",
      armId: fd.get("armId") ?? "",
      stream: fd.get("stream") || "general",
      address: fd.get("address") ?? "",
      bloodGroup: fd.get("bloodGroup") ?? "",
      genotype: fd.get("genotype") ?? "",
      allergies: fd.get("allergies") ?? "",
      medicalNotes: fd.get("medicalNotes") ?? "",
      admissionDate: fd.get("admissionDate") || undefined,
      guardianFirstName: fd.get("guardianFirstName") ?? "",
      guardianLastName: fd.get("guardianLastName") ?? "",
      guardianRelationship: fd.get("guardianRelationship") ?? "Parent",
      guardianPhone: fd.get("guardianPhone") ?? "",
      guardianEmail: fd.get("guardianEmail") ?? "",
    });
    if (!parsed.ok) return parsed.state;
    const d = parsed.data;
    if (!ctx.levels.includes(d.level)) return fail("Choose a level offered by this school.", { level: "Not offered here." });

    const db = await getDb();
    let classId = d.classId || "";
    let armId = d.armId || "";
    if (armId) {
      const arm = (await db.select().from(s.arms).where(and(eq(s.arms.id, armId), eq(s.arms.schoolId, ctx.school.id))).limit(1))[0];
      if (!arm) return fail("Selected arm was not found.", { armId: "Choose a valid arm." });
      classId = arm.classId;
    } else if (classId) {
      const cls = (await db.select().from(s.classes).where(and(eq(s.classes.id, classId), eq(s.classes.schoolId, ctx.school.id))).limit(1))[0];
      if (!cls) return fail("Selected class was not found.", { classId: "Choose a valid class." });
    }

    const admissionNumber = await nextAdmissionNumber(db, ctx.school.id, ctx.school.admissionPattern);
    const studentId = crypto.randomUUID();
    await db.insert(s.students).values({
      id: studentId,
      schoolId: ctx.school.id,
      admissionNumber,
      firstName: d.firstName,
      middleName: d.middleName ?? "",
      lastName: d.lastName,
      gender: d.gender,
      dateOfBirth: d.dateOfBirth,
      level: d.level,
      classId: classId || null,
      armId: armId || null,
      stream: d.stream ?? "general",
      address: d.address ?? "",
      bloodGroup: d.bloodGroup ?? "",
      genotype: d.genotype ?? "",
      allergies: d.allergies ?? "",
      medicalNotes: d.medicalNotes ?? "",
      status: "active",
      admissionDate: d.admissionDate || new Date().toISOString().slice(0, 10),
      createdBy: ctx.user!.id,
    });

    if (d.guardianFirstName && d.guardianLastName && d.guardianPhone) {
      await linkGuardian(ctx, studentId, {
        firstName: d.guardianFirstName,
        lastName: d.guardianLastName,
        relationship: d.guardianRelationship,
        phone: d.guardianPhone,
        email: d.guardianEmail,
      });
    }
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user!.id, actorRole: ctx.activeRole ?? "", action: "student.created", resourceType: "student", resourceId: studentId, metadata: { admissionNumber } });
    revalidateAdmin(ctx.school.slug, "/students");
    return succeed(`Student enrolled — admission number ${admissionNumber}.`, `/s/${ctx.school.slug}/admin/students/${studentId}`);
  } catch (err) {
    return formError(err);
  }
}

export async function updateStudentAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await adminCtx(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "students:manage");
    const studentId = String(fd.get("studentId") ?? "");
    const db = await getDb();
    const existing = (await db.select().from(s.students).where(and(eq(s.students.id, studentId), eq(s.students.schoolId, ctx.school.id))).limit(1))[0];
    if (!existing) return fail("Student not found.");
    const parsed = parseWith(studentSchema, {
      firstName: fd.get("firstName"),
      middleName: fd.get("middleName") ?? "",
      lastName: fd.get("lastName"),
      gender: fd.get("gender"),
      dateOfBirth: fd.get("dateOfBirth"),
      level: fd.get("level"),
      classId: fd.get("classId") ?? "",
      armId: fd.get("armId") ?? "",
      stream: fd.get("stream") || "general",
      address: fd.get("address") ?? "",
      bloodGroup: fd.get("bloodGroup") ?? "",
      genotype: fd.get("genotype") ?? "",
      allergies: fd.get("allergies") ?? "",
      medicalNotes: fd.get("medicalNotes") ?? "",
      admissionDate: existing.admissionDate,
      guardianFirstName: "",
      guardianLastName: "",
      guardianRelationship: "Parent",
      guardianPhone: "",
      guardianEmail: "",
    });
    if (!parsed.ok) return parsed.state;
    const d = parsed.data;
    let classId = d.classId || null;
    let armId = d.armId || null;
    if (armId) {
      const arm = (await db.select().from(s.arms).where(and(eq(s.arms.id, armId), eq(s.arms.schoolId, ctx.school.id))).limit(1))[0];
      if (!arm) return fail("Selected arm was not found.");
      classId = arm.classId;
    }
    const rawStatus = String(fd.get("status") ?? existing.status);
    const allowedStatuses = ["active", "graduated", "withdrawn", "transferred", "suspended"] as const;
    const status = (allowedStatuses as readonly string[]).includes(rawStatus) ? (rawStatus as (typeof allowedStatuses)[number]) : existing.status;
    await db
      .update(s.students)
      .set({
        firstName: d.firstName,
        middleName: d.middleName ?? "",
        lastName: d.lastName,
        gender: d.gender,
        dateOfBirth: d.dateOfBirth,
        level: d.level,
        classId,
        armId,
        stream: d.stream ?? "general",
        address: d.address ?? "",
        bloodGroup: d.bloodGroup ?? "",
        genotype: d.genotype ?? "",
        allergies: d.allergies ?? "",
        medicalNotes: d.medicalNotes ?? "",
        status,
        updatedAt: new Date(),
      })
      .where(and(eq(s.students.id, studentId), eq(s.students.schoolId, ctx.school.id)));
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user!.id, actorRole: ctx.activeRole ?? "", action: "student.updated", resourceType: "student", resourceId: studentId });
    revalidateAdmin(ctx.school.slug, `/students/${studentId}`);
    return succeed("Student record updated.");
  } catch (err) {
    return formError(err);
  }
}

export async function archiveStudentAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await adminCtx(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "students:manage");
    const studentId = String(fd.get("studentId") ?? "");
    const db = await getDb();
    await db
      .update(s.students)
      .set({ status: "withdrawn", updatedAt: new Date() })
      .where(and(eq(s.students.id, studentId), eq(s.students.schoolId, ctx.school.id)));
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user!.id, actorRole: ctx.activeRole ?? "", action: "student.archived", resourceType: "student", resourceId: studentId });
    revalidateAdmin(ctx.school.slug, "/students");
    return succeed("Student archived.", `/s/${ctx.school.slug}/admin/students`);
  } catch (err) {
    return formError(err);
  }
}

export async function addGuardianAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await adminCtx(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "students:manage");
    const studentId = String(fd.get("studentId") ?? "");
    const db = await getDb();
    const student = (await db.select().from(s.students).where(and(eq(s.students.id, studentId), eq(s.students.schoolId, ctx.school.id))).limit(1))[0];
    if (!student) return fail("Student not found.");
    const firstName = String(fd.get("firstName") ?? "").trim();
    const lastName = String(fd.get("lastName") ?? "").trim();
    const phone = String(fd.get("phone") ?? "").trim();
    if (!firstName || !lastName || phone.length < 7) return fail("Enter the guardian's name and a valid phone number.");
    await linkGuardian(ctx, studentId, {
      firstName,
      lastName,
      relationship: String(fd.get("relationship") ?? "Parent"),
      phone,
      email: String(fd.get("email") ?? ""),
      occupation: String(fd.get("occupation") ?? ""),
    }, false);
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user!.id, actorRole: ctx.activeRole ?? "", action: "guardian.linked", resourceType: "student", resourceId: studentId });
    revalidateAdmin(ctx.school.slug, `/students/${studentId}`);
    return succeed("Guardian linked to student.");
  } catch (err) {
    return formError(err);
  }
}

/* ---------------------------------- Staff ---------------------------------- */

export async function createStaffAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await adminCtx(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "staff:manage");
    const parsed = parseWith(staffSchema, {
      firstName: fd.get("firstName"),
      lastName: fd.get("lastName"),
      email: fd.get("email") ?? "",
      phone: fd.get("phone"),
      jobTitle: fd.get("jobTitle"),
      department: fd.get("department") ?? "",
      qualification: fd.get("qualification") ?? "",
      hireDate: fd.get("hireDate") || undefined,
      role: fd.get("role") || undefined,
    });
    if (!parsed.ok) return parsed.state;
    const d = parsed.data;
    const rec = await createStaffRecord(ctx, {
      firstName: d.firstName,
      lastName: d.lastName,
      email: d.email ?? "",
      phone: d.phone,
      jobTitle: d.jobTitle,
      department: d.department ?? "",
      qualification: d.qualification ?? "",
      hireDate: d.hireDate,
      role: d.role,
    });
    if (rec.tempPassword && d.email) {
      await sendEmail({
        to: d.email,
        subject: `Your ${ctx.school.name} staff portal account`,
        html: emailLayout("Welcome to the staff portal", `<p>Hello ${d.firstName},</p><p>An account has been created for you at ${ctx.school.name}.</p><p>Email: <strong>${d.email}</strong><br/>Temporary password: <strong>${rec.tempPassword}</strong></p><p>Please change your password after signing in.</p>`, { label: "Sign in", url: absoluteUrl(`/s/${ctx.school.slug}/login`) }),
      });
    }
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user!.id, actorRole: ctx.activeRole ?? "", action: "staff.created", resourceType: "staff", resourceId: rec.staffId });
    revalidateAdmin(ctx.school.slug, "/staff");
    return succeed(rec.tempPassword ? `Staff member added. Temporary password: ${rec.tempPassword}` : "Staff member added.");
  } catch (err) {
    return formError(err);
  }
}

export async function setStaffStatusAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await adminCtx(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "staff:manage");
    const staffId = String(fd.get("staffId") ?? "");
    const raw = String(fd.get("status") ?? "");
    const allowed = ["active", "on_leave", "suspended", "exited"] as const;
    if (!(allowed as readonly string[]).includes(raw)) return fail("Invalid status.");
    const status = raw as (typeof allowed)[number];
    const db = await getDb();
    await db.update(s.staff).set({ status, updatedAt: new Date() }).where(and(eq(s.staff.id, staffId), eq(s.staff.schoolId, ctx.school.id)));
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user!.id, actorRole: ctx.activeRole ?? "", action: "staff.status_changed", resourceType: "staff", resourceId: staffId, metadata: { status } });
    revalidateAdmin(ctx.school.slug, "/staff");
    return succeed(`Staff status set to ${status}.`);
  } catch (err) {
    return formError(err);
  }
}

export async function recordStaffAttendanceAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await adminCtx(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "staff:manage");
    const staffId = String(fd.get("staffId") ?? "");
    const date = String(fd.get("date") ?? "");
    const raw = String(fd.get("status") ?? "present");
    const allowed = ["present", "absent", "late", "on_leave"] as const;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !(allowed as readonly string[]).includes(raw)) return fail("Enter a valid date and status.");
    const status = raw as (typeof allowed)[number];
    const db = await getDb();
    const staffRow = (await db.select().from(s.staff).where(and(eq(s.staff.id, staffId), eq(s.staff.schoolId, ctx.school.id))).limit(1))[0];
    if (!staffRow) return fail("Staff member not found.");
    const existing = (await db.select().from(s.staffAttendance).where(and(eq(s.staffAttendance.schoolId, ctx.school.id), eq(s.staffAttendance.staffId, staffId), eq(s.staffAttendance.date, date))).limit(1))[0];
    if (existing) {
      await db.update(s.staffAttendance).set({ status, recordedBy: ctx.user!.id }).where(eq(s.staffAttendance.id, existing.id));
    } else {
      await db.insert(s.staffAttendance).values({ id: crypto.randomUUID(), schoolId: ctx.school.id, staffId, date, status, recordedBy: ctx.user!.id });
    }
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user!.id, actorRole: ctx.activeRole ?? "", action: "staff.attendance_recorded", resourceType: "staff", resourceId: staffId, metadata: { date, status } });
    revalidateAdmin(ctx.school.slug, "/staff");
    return succeed(`Attendance recorded for ${staffRow.firstName} ${staffRow.lastName}.`);
  } catch (err) {
    return formError(err);
  }
}

/* -------------------------------- Admissions -------------------------------- */

export async function decideApplicationAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await adminCtx(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "admissions:manage");
    const parsed = parseWith(applicationDecisionSchema, {
      applicationId: fd.get("applicationId"),
      status: fd.get("status"),
      examDate: fd.get("examDate") ?? "",
      interviewDate: fd.get("interviewDate") ?? "",
      entranceScore: fd.get("entranceScore") === "" || fd.get("entranceScore") === null ? "" : fd.get("entranceScore"),
      note: fd.get("note") ?? "",
    });
    if (!parsed.ok) return parsed.state;
    const d = parsed.data;
    const db = await getDb();
    const app = (await db.select().from(s.applications).where(and(eq(s.applications.id, d.applicationId), eq(s.applications.schoolId, ctx.school.id))).limit(1))[0];
    if (!app) return fail("Application not found.");
    if (app.status === "enrolled") return fail("This application has already been enrolled as a student.");
    await db
      .update(s.applications)
      .set({
        status: d.status,
        examDate: d.examDate || null,
        interviewDate: d.interviewDate || null,
        entranceScore: typeof d.entranceScore === "number" ? d.entranceScore : null,
        decisionNotes: d.note || app.decisionNotes,
        updatedAt: new Date(),
      })
      .where(and(eq(s.applications.id, app.id), eq(s.applications.schoolId, ctx.school.id)));
    await db.insert(s.applicationEvents).values({ id: crypto.randomUUID(), schoolId: ctx.school.id, applicationId: app.id, status: d.status, note: d.note || `Status updated to ${d.status.replace(/_/g, " ")}` });
    await sendEmail({
      to: app.parentEmail,
      subject: `Admissions update — ${app.reference} (${ctx.school.name})`,
      html: emailLayout(
        `Update on ${app.firstName}'s application`,
        `<p>Dear ${app.parentName},</p><p>The status of application <strong>${app.reference}</strong> is now <strong>${d.status.replace(/_/g, " ")}</strong>.</p>${d.note ? `<p>${d.note}</p>` : ""}${d.examDate ? `<p>Entrance assessment date: <strong>${d.examDate}</strong></p>` : ""}${d.interviewDate ? `<p>Interview date: <strong>${d.interviewDate}</strong></p>` : ""}<p>You can track progress any time with your reference number.</p>`,
        { label: "Track application", url: absoluteUrl(`/s/${ctx.school.slug}/apply/status?ref=${app.reference}`) },
      ),
    });
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user!.id, actorRole: ctx.activeRole ?? "", action: "application.decided", resourceType: "application", resourceId: app.id, metadata: { status: d.status } });
    revalidateAdmin(ctx.school.slug, "/admissions");
    return succeed(`Application ${app.reference} updated to ${d.status.replace(/_/g, " ")}. Parent notified by email.`);
  } catch (err) {
    return formError(err);
  }
}

export async function enrollApplicationAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await adminCtx(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "admissions:manage");
    const applicationId = String(fd.get("applicationId") ?? "");
    const armId = String(fd.get("armId") ?? "");
    const db = await getDb();
    const app = (await db.select().from(s.applications).where(and(eq(s.applications.id, applicationId), eq(s.applications.schoolId, ctx.school.id))).limit(1))[0];
    if (!app) return fail("Application not found.");
    if (app.status !== "accepted") return fail("Only accepted applications can be enrolled. Accept the application first.");
    let classId: string | null = null;
    if (armId) {
      const arm = (await db.select().from(s.arms).where(and(eq(s.arms.id, armId), eq(s.arms.schoolId, ctx.school.id))).limit(1))[0];
      if (!arm) return fail("Selected class arm was not found.");
      classId = arm.classId;
    }
    const admissionNumber = await nextAdmissionNumber(db, ctx.school.id, ctx.school.admissionPattern);
    const studentId = crypto.randomUUID();
    await db.insert(s.students).values({
      id: studentId,
      schoolId: ctx.school.id,
      admissionNumber,
      firstName: app.firstName,
      middleName: app.otherNames ?? "",
      lastName: app.lastName,
      gender: app.gender as "male" | "female",
      dateOfBirth: app.dateOfBirth,
      level: app.level,
      classId,
      armId: armId || null,
      stream: "general",
      address: app.address ?? "",
      medicalNotes: app.medicalNotes ?? "",
      status: "active",
      admissionDate: new Date().toISOString().slice(0, 10),
      createdBy: ctx.user!.id,
    });
    const parts = app.parentName.trim().split(/\s+/);
    await linkGuardian(ctx, studentId, {
      firstName: parts[0] ?? app.parentName,
      lastName: parts.slice(1).join(" ") || parts[0] || "",
      phone: app.parentPhone,
      email: app.parentEmail,
      address: app.address ?? "",
    });
    await db.update(s.applications).set({ status: "enrolled", convertedStudentId: studentId, updatedAt: new Date() }).where(eq(s.applications.id, app.id));
    await db.insert(s.applicationEvents).values({ id: crypto.randomUUID(), schoolId: ctx.school.id, applicationId: app.id, status: "enrolled", note: `Enrolled as student ${admissionNumber}` });
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user!.id, actorRole: ctx.activeRole ?? "", action: "application.enrolled", resourceType: "student", resourceId: studentId, metadata: { applicationId, admissionNumber } });
    revalidateAdmin(ctx.school.slug, "/admissions");
    return succeed(`Enrolled ${app.firstName} ${app.lastName} with admission number ${admissionNumber}. Parent portal account ready for ${app.parentEmail}.`, `/s/${ctx.school.slug}/admin/students/${studentId}`);
  } catch (err) {
    return formError(err);
  }
}

/* -------------------------------- Academics -------------------------------- */

export async function createClassAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await adminCtx(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "academics:manage");
    const parsed = parseWith(classSchema, { name: fd.get("name"), level: fd.get("level"), sortOrder: fd.get("sortOrder") || 0 });
    if (!parsed.ok) return parsed.state;
    const db = await getDb();
    const dup = await db.select({ id: s.classes.id }).from(s.classes).where(and(eq(s.classes.schoolId, ctx.school.id), eq(s.classes.name, parsed.data.name))).limit(1);
    if (dup[0]) return fail("A class with that name already exists.");
    await db.insert(s.classes).values({ id: crypto.randomUUID(), schoolId: ctx.school.id, name: parsed.data.name, level: parsed.data.level, sortOrder: parsed.data.sortOrder ?? 0 });
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user!.id, actorRole: ctx.activeRole ?? "", action: "class.created", resourceType: "class" });
    revalidateAdmin(ctx.school.slug, "/academics");
    return succeed("Class created.");
  } catch (err) {
    return formError(err);
  }
}

export async function createArmAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await adminCtx(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "academics:manage");
    const parsed = parseWith(armSchema, { classId: fd.get("classId"), name: fd.get("name"), capacity: fd.get("capacity") || 40, formTeacherId: fd.get("formTeacherId") ?? "" });
    if (!parsed.ok) return parsed.state;
    const db = await getDb();
    const cls = (await db.select().from(s.classes).where(and(eq(s.classes.id, parsed.data.classId), eq(s.classes.schoolId, ctx.school.id))).limit(1))[0];
    if (!cls) return fail("Class not found.");
    const dup = await db.select({ id: s.arms.id }).from(s.arms).where(and(eq(s.arms.classId, cls.id), eq(s.arms.name, parsed.data.name))).limit(1);
    if (dup[0]) return fail("That arm already exists for this class.");
    await db.insert(s.arms).values({ id: crypto.randomUUID(), schoolId: ctx.school.id, classId: cls.id, name: parsed.data.name, capacity: parsed.data.capacity ?? 40, formTeacherId: parsed.data.formTeacherId || null });
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user!.id, actorRole: ctx.activeRole ?? "", action: "arm.created" });
    revalidateAdmin(ctx.school.slug, "/academics");
    return succeed(`Arm ${cls.name} ${parsed.data.name} created.`);
  } catch (err) {
    return formError(err);
  }
}

export async function createSubjectAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await adminCtx(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "academics:manage");
    const parsed = parseWith(subjectSchema, { name: fd.get("name"), code: fd.get("code"), level: fd.get("level"), stream: fd.get("stream") || "general", isCore: fd.get("isCore") === "on" || fd.get("isCore") === "true" });
    if (!parsed.ok) return parsed.state;
    const db = await getDb();
    const dup = await db.select({ id: s.subjects.id }).from(s.subjects).where(and(eq(s.subjects.schoolId, ctx.school.id), eq(s.subjects.level, parsed.data.level), eq(s.subjects.code, parsed.data.code))).limit(1);
    if (dup[0]) return fail("A subject with that code already exists for this level.");
    await db.insert(s.subjects).values({ id: crypto.randomUUID(), schoolId: ctx.school.id, name: parsed.data.name, code: parsed.data.code, level: parsed.data.level, stream: parsed.data.stream ?? "general", isCore: parsed.data.isCore ?? true });
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user!.id, actorRole: ctx.activeRole ?? "", action: "subject.created" });
    revalidateAdmin(ctx.school.slug, "/academics");
    return succeed("Subject created.");
  } catch (err) {
    return formError(err);
  }
}

export async function assignSubjectAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await adminCtx(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "academics:manage");
    const parsed = parseWith(classSubjectSchema, { armId: fd.get("armId"), subjectId: fd.get("subjectId"), teacherId: fd.get("teacherId") ?? "" });
    if (!parsed.ok) return parsed.state;
    const db = await getDb();
    const [arm, subject] = await Promise.all([
      db.select().from(s.arms).where(and(eq(s.arms.id, parsed.data.armId), eq(s.arms.schoolId, ctx.school.id))).limit(1).then((r) => r[0]),
      db.select().from(s.subjects).where(and(eq(s.subjects.id, parsed.data.subjectId), eq(s.subjects.schoolId, ctx.school.id))).limit(1).then((r) => r[0]),
    ]);
    if (!arm || !subject) return fail("Arm or subject not found.");
    const dup = await db.select({ id: s.classSubjects.id }).from(s.classSubjects).where(and(eq(s.classSubjects.armId, arm.id), eq(s.classSubjects.subjectId, subject.id))).limit(1);
    if (dup[0]) {
      await db.update(s.classSubjects).set({ teacherId: parsed.data.teacherId || null }).where(eq(s.classSubjects.id, dup[0].id));
      return succeed("Subject teacher updated.");
    }
    await db.insert(s.classSubjects).values({ id: crypto.randomUUID(), schoolId: ctx.school.id, armId: arm.id, subjectId: subject.id, teacherId: parsed.data.teacherId || null });
    revalidateAdmin(ctx.school.slug, "/academics");
    return succeed("Subject assigned to arm.");
  } catch (err) {
    return formError(err);
  }
}

export async function removeClassSubjectAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await adminCtx(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "academics:manage");
    const id = String(fd.get("id") ?? "");
    const db = await getDb();
    await db.delete(s.classSubjects).where(and(eq(s.classSubjects.id, id), eq(s.classSubjects.schoolId, ctx.school.id)));
    revalidateAdmin(ctx.school.slug, "/academics");
    return succeed("Subject removed from arm.");
  } catch (err) {
    return formError(err);
  }
}

export async function addTimetableSlotAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await adminCtx(String(fd.get("slug") ?? ""));
    if (!ctx.can("academics:manage") && !ctx.can("timetable:manage")) return fail("You do not have permission to edit the timetable.");
    const parsed = parseWith(timetableSlotSchema, {
      armId: fd.get("armId"),
      subjectId: fd.get("subjectId"),
      teacherId: fd.get("teacherId") ?? "",
      dayOfWeek: fd.get("dayOfWeek"),
      startTime: fd.get("startTime"),
      endTime: fd.get("endTime"),
      room: fd.get("room") ?? "",
    });
    if (!parsed.ok) return parsed.state;
    const d = parsed.data;
    if (d.startTime >= d.endTime) return fail("End time must be after start time.", { endTime: "End time must be after start time." });
    const db = await getDb();
    const arm = (await db.select().from(s.arms).where(and(eq(s.arms.id, d.armId), eq(s.arms.schoolId, ctx.school.id))).limit(1))[0];
    if (!arm) return fail("Arm not found.");
    if (d.teacherId) {
      const clash = await db
        .select({ id: s.timetableSlots.id })
        .from(s.timetableSlots)
        .where(and(eq(s.timetableSlots.schoolId, ctx.school.id), eq(s.timetableSlots.teacherId, d.teacherId), eq(s.timetableSlots.dayOfWeek, d.dayOfWeek), sql`${s.timetableSlots.startTime} < ${d.endTime} and ${s.timetableSlots.endTime} > ${d.startTime}`))
        .limit(1);
      if (clash[0]) return fail("That teacher already has a lesson at this time.");
    }
    const armClash = await db
      .select({ id: s.timetableSlots.id })
      .from(s.timetableSlots)
      .where(and(eq(s.timetableSlots.schoolId, ctx.school.id), eq(s.timetableSlots.armId, d.armId), eq(s.timetableSlots.dayOfWeek, d.dayOfWeek), sql`${s.timetableSlots.startTime} < ${d.endTime} and ${s.timetableSlots.endTime} > ${d.startTime}`))
      .limit(1);
    if (armClash[0]) return fail("This arm already has a lesson at this time.");
    await db.insert(s.timetableSlots).values({
      id: crypto.randomUUID(),
      schoolId: ctx.school.id,
      armId: d.armId,
      subjectId: d.subjectId,
      teacherId: d.teacherId || null,
      dayOfWeek: d.dayOfWeek,
      startTime: d.startTime,
      endTime: d.endTime,
      room: d.room ?? "",
    });
    revalidatePath(`/s/${ctx.school.slug}/admin/timetable`);
    revalidatePath(`/s/${ctx.school.slug}/teacher/timetable`);
    return succeed("Timetable slot added.");
  } catch (err) {
    return formError(err);
  }
}

export async function deleteTimetableSlotAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await adminCtx(String(fd.get("slug") ?? ""));
    if (!ctx.can("academics:manage") && !ctx.can("timetable:manage")) return fail("You do not have permission to edit the timetable.");
    const id = String(fd.get("id") ?? "");
    const db = await getDb();
    await db.delete(s.timetableSlots).where(and(eq(s.timetableSlots.id, id), eq(s.timetableSlots.schoolId, ctx.school.id)));
    revalidatePath(`/s/${ctx.school.slug}/admin/timetable`);
    return succeed("Timetable slot removed.");
  } catch (err) {
    return formError(err);
  }
}

/* -------------------------------- Attendance -------------------------------- */

export async function markAttendanceAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getTenantContext(String(fd.get("slug") ?? ""));
    if (!ctx?.user) return fail("Please sign in again.");
    const portal = ctx.can("students:manage") || ctx.can("academics:manage") ? "admin" : "teacher";
    if (!canAccessPortal(ctx.roles, portal) && !ctx.can("attendance:mark")) return fail("You do not have permission to mark attendance.");
    assertPermission(ctx, "attendance:mark");
    const armId = String(fd.get("armId") ?? "");
    const date = String(fd.get("date") ?? "");
    if (!armId || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail("Choose an arm and a valid date.");
    const statuses: Record<string, "present" | "absent" | "late" | "excused"> = {};
    for (const [k, v] of fd.entries()) {
      if (k.startsWith("status_") && typeof v === "string" && ["present", "absent", "late", "excused"].includes(v)) {
        statuses[k.slice(7)] = v as "present" | "absent" | "late" | "excused";
      }
    }
    if (!Object.keys(statuses).length) return fail("No attendance statuses were submitted.");
    const parsed = parseWith(attendanceSchema, { armId, date, statuses });
    if (!parsed.ok) return parsed.state;
    const db = await getDb();
    const arm = (await db.select().from(s.arms).where(and(eq(s.arms.id, armId), eq(s.arms.schoolId, ctx.school.id))).limit(1))[0];
    if (!arm) return fail("Arm not found.");
    const roster = await db.select({ id: s.students.id }).from(s.students).where(and(eq(s.students.schoolId, ctx.school.id), eq(s.students.armId, armId), eq(s.students.status, "active")));
    const valid = new Set(roster.map((r) => r.id));
    const now = new Date();
    for (const [studentId, status] of Object.entries(parsed.data.statuses)) {
      if (!valid.has(studentId)) continue;
      const existing = (await db.select().from(s.attendanceRecords).where(and(eq(s.attendanceRecords.schoolId, ctx.school.id), eq(s.attendanceRecords.studentId, studentId), eq(s.attendanceRecords.date, date))).limit(1))[0];
      if (existing) {
        await db.update(s.attendanceRecords).set({ status, armId, markedBy: ctx.user.id, updatedAt: now }).where(eq(s.attendanceRecords.id, existing.id));
      } else {
        await db.insert(s.attendanceRecords).values({ id: crypto.randomUUID(), schoolId: ctx.school.id, armId, studentId, date, status, markedBy: ctx.user.id });
      }
    }
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user.id, actorRole: ctx.activeRole ?? "", action: "attendance.marked", resourceType: "arm", resourceId: armId, metadata: { date, count: Object.keys(parsed.data.statuses).length } });
    revalidatePath(`/s/${ctx.school.slug}/admin/attendance`);
    revalidatePath(`/s/${ctx.school.slug}/teacher/attendance`);
    return succeed(`Attendance saved for ${arm.name} on ${date}.`);
  } catch (err) {
    return formError(err);
  }
}

/** Guard used by other admin modules to keep imports honest. */
export async function _adminGuard(slug: string) {
  return adminCtx(slug);
}
