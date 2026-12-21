import { and, asc, desc, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { apiError, resolveApiTenant } from "@/lib/api";
import { csvResponse, toCsv, type CsvValue } from "@/lib/csv";
import type { Permission } from "@/lib/rbac";

export const dynamic = "force-dynamic";

const DATASET_PERMISSION: Record<string, Permission> = {
  students: "students:read",
  staff: "staff:read",
  invoices: "fees:read",
  payments: "fees:read",
  attendance: "attendance:read",
  results: "results:read",
  applications: "admissions:read",
};

/** CSV export of a school's records. Requires a signed-in admin-portal user with read access to the dataset. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ dataset: string }> }) {
  const { dataset } = await params;
  const permission = DATASET_PERMISSION[dataset];
  if (!permission) return apiError(404, `Unknown export dataset "${dataset}".`);
  const ctx = await resolveApiTenant(req);
  if (!ctx) return apiError(404, "School not found.");
  if (!ctx.user) return apiError(401, "Please sign in to export data.");
  if (!ctx.can(permission)) return apiError(403, "You do not have permission to export this data.");

  const db = await getDb();
  const schoolId = ctx.school.id;
  const stamp = new Date().toISOString().slice(0, 10);
  const nameBase = `${ctx.school.slug}-${dataset}-${stamp}`;

  if (dataset === "students") {
    const rows = await db
      .select({ st: s.students, className: s.classes.name, armName: s.arms.name })
      .from(s.students)
      .leftJoin(s.arms, eq(s.arms.id, s.students.armId))
      .leftJoin(s.classes, eq(s.classes.id, s.arms.classId))
      .where(and(eq(s.students.schoolId, schoolId)))
      .orderBy(asc(s.students.admissionNumber));
    const guardians = await db
      .select({ studentId: s.studentGuardians.studentId, isPrimary: s.studentGuardians.isPrimary, first: s.guardians.firstName, last: s.guardians.lastName, phone: s.guardians.phone, email: s.guardians.email })
      .from(s.studentGuardians)
      .innerJoin(s.guardians, eq(s.guardians.id, s.studentGuardians.guardianId))
      .where(eq(s.studentGuardians.schoolId, schoolId));
    const gMap = new Map<string, (typeof guardians)[number]>();
    for (const g of guardians) {
      const existing = gMap.get(g.studentId);
      if (!existing || (g.isPrimary && !existing.isPrimary)) gMap.set(g.studentId, g);
    }
    const headers = ["Admission No", "First Name", "Middle Name", "Last Name", "Gender", "Date of Birth", "Level", "Class", "Arm", "Stream", "Status", "Admission Date", "Blood Group", "Genotype", "Guardian", "Guardian Phone", "Guardian Email", "Address"];
    const data: CsvValue[][] = rows.map(({ st, className, armName }) => {
      const g = gMap.get(st.id);
      return [st.admissionNumber, st.firstName, st.middleName, st.lastName, st.gender, st.dateOfBirth, st.level, className ?? "", armName ?? "", st.stream, st.status, st.admissionDate, st.bloodGroup, st.genotype, g ? `${g.first} ${g.last}` : "", g?.phone ?? "", g?.email ?? "", st.address];
    });
    return csvResponse(nameBase, toCsv(headers, data));
  }

  if (dataset === "staff") {
    const rows = await db.select().from(s.staff).where(eq(s.staff.schoolId, schoolId)).orderBy(asc(s.staff.lastName), asc(s.staff.firstName));
    const headers = ["Staff No", "First Name", "Last Name", "Email", "Phone", "Job Title", "Department", "Qualification", "Hire Date", "Status"];
    const data: CsvValue[][] = rows.map((x) => [x.staffNumber, x.firstName, x.lastName, x.email, x.phone, x.jobTitle, x.department, x.qualification, x.hireDate, x.status]);
    return csvResponse(nameBase, toCsv(headers, data));
  }

  if (dataset === "invoices") {
    const rows = await db
      .select({ inv: s.invoices, firstName: s.students.firstName, lastName: s.students.lastName, admissionNumber: s.students.admissionNumber, termName: s.terms.name, sessionName: s.academicSessions.name })
      .from(s.invoices)
      .innerJoin(s.students, eq(s.students.id, s.invoices.studentId))
      .innerJoin(s.terms, eq(s.terms.id, s.invoices.termId))
      .innerJoin(s.academicSessions, eq(s.academicSessions.id, s.terms.sessionId))
      .where(eq(s.invoices.schoolId, schoolId))
      .orderBy(desc(s.invoices.createdAt));
    const headers = ["Reference", "Student", "Admission No", "Session", "Term", "Subtotal", "Discount", "Total", "Amount Paid", "Balance", "Status", "Due Date", "Created At"];
    const data: CsvValue[][] = rows.map(({ inv, firstName, lastName, admissionNumber, termName, sessionName }) => [
      inv.reference,
      `${firstName} ${lastName}`,
      admissionNumber,
      sessionName,
      termName,
      inv.subtotal,
      inv.discount,
      inv.total,
      inv.amountPaid,
      Math.max(0, inv.total - inv.amountPaid),
      inv.status,
      inv.dueDate,
      inv.createdAt,
    ]);
    return csvResponse(nameBase, toCsv(headers, data));
  }

  if (dataset === "payments") {
    const rows = await db
      .select({ p: s.payments, invoiceRef: s.invoices.reference, firstName: s.students.firstName, lastName: s.students.lastName, admissionNumber: s.students.admissionNumber })
      .from(s.payments)
      .innerJoin(s.invoices, eq(s.invoices.id, s.payments.invoiceId))
      .innerJoin(s.students, eq(s.students.id, s.payments.studentId))
      .where(eq(s.payments.schoolId, schoolId))
      .orderBy(desc(s.payments.createdAt));
    const headers = ["Reference", "Invoice", "Student", "Admission No", "Amount", "Method", "Status", "Paid At", "Recorded By", "Provider Ref", "Notes"];
    const data: CsvValue[][] = rows.map(({ p, invoiceRef, firstName, lastName, admissionNumber }) => [
      p.reference,
      invoiceRef,
      `${firstName} ${lastName}`,
      admissionNumber,
      p.amount,
      p.method,
      p.status,
      p.paidAt,
      p.recordedBy ?? "",
      p.providerRef ?? "",
      p.notes,
    ]);
    return csvResponse(nameBase, toCsv(headers, data));
  }

  if (dataset === "attendance") {
    const rows = await db
      .select({ ar: s.attendanceRecords, firstName: s.students.firstName, lastName: s.students.lastName, admissionNumber: s.students.admissionNumber, className: s.classes.name, armName: s.arms.name })
      .from(s.attendanceRecords)
      .innerJoin(s.students, eq(s.students.id, s.attendanceRecords.studentId))
      .innerJoin(s.arms, eq(s.arms.id, s.attendanceRecords.armId))
      .innerJoin(s.classes, eq(s.classes.id, s.arms.classId))
      .where(eq(s.attendanceRecords.schoolId, schoolId))
      .orderBy(desc(s.attendanceRecords.date))
      .limit(20000);
    const headers = ["Date", "Student", "Admission No", "Class", "Arm", "Status", "Note"];
    const data: CsvValue[][] = rows.map(({ ar, firstName, lastName, admissionNumber, className, armName }) => [
      ar.date,
      `${firstName} ${lastName}`,
      admissionNumber,
      className,
      armName,
      ar.status,
      ar.note,
    ]);
    return csvResponse(nameBase, toCsv(headers, data));
  }

  if (dataset === "results") {
    const rows = await db
      .select({ a: s.assessments, firstName: s.students.firstName, lastName: s.students.lastName, admissionNumber: s.students.admissionNumber, subjectName: s.subjects.name, termName: s.terms.name, sessionName: s.academicSessions.name })
      .from(s.assessments)
      .innerJoin(s.students, eq(s.students.id, s.assessments.studentId))
      .innerJoin(s.subjects, eq(s.subjects.id, s.assessments.subjectId))
      .innerJoin(s.terms, eq(s.terms.id, s.assessments.termId))
      .innerJoin(s.academicSessions, eq(s.academicSessions.id, s.terms.sessionId))
      .where(eq(s.assessments.schoolId, schoolId))
      .orderBy(desc(s.terms.startDate), asc(s.students.lastName), asc(s.subjects.name));
    const headers = ["Session", "Term", "Student", "Admission No", "Subject", "CA1", "CA2", "Exam", "Total", "Grade", "Remark"];
    const data: CsvValue[][] = rows.map(({ a, firstName, lastName, admissionNumber, subjectName, termName, sessionName }) => [
      sessionName,
      termName,
      `${firstName} ${lastName}`,
      admissionNumber,
      subjectName,
      a.ca1,
      a.ca2,
      a.exam,
      a.total,
      a.grade,
      a.remark,
    ]);
    return csvResponse(nameBase, toCsv(headers, data));
  }

  // applications
  const rows = await db.select().from(s.applications).where(eq(s.applications.schoolId, schoolId)).orderBy(desc(s.applications.createdAt));
  const headers = ["Reference", "Level", "First Name", "Last Name", "Other Names", "Gender", "Date of Birth", "Parent Name", "Parent Email", "Parent Phone", "Previous School", "Status", "Entrance Score", "Exam Date", "Interview Date", "Decision Notes", "Submitted At"];
  const data: CsvValue[][] = rows.map((a) => [
    a.reference,
    a.level,
    a.firstName,
    a.lastName,
    a.otherNames,
    a.gender,
    a.dateOfBirth,
    a.parentName,
    a.parentEmail,
    a.parentPhone,
    a.previousSchool,
    a.status,
    a.entranceScore,
    a.examDate,
    a.interviewDate,
    a.decisionNotes,
    a.createdAt,
  ]);
  return csvResponse(nameBase, toCsv(headers, data));
}
