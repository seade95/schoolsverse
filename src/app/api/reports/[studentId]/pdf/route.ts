import { and, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { apiError, pdfResponse, resolveApiTenant, safeFilename } from "@/lib/api";
import { canAccessPortal } from "@/lib/rbac";
import { teacherAssignments } from "@/lib/portal-data";
import { activeTerm } from "@/lib/school-queries";
import { loadReportCard } from "@/lib/results";
import { buildReportCardPdf } from "@/lib/pdf";
import { absoluteUrl } from "@/lib/messaging";

export const dynamic = "force-dynamic";

/** Download / print a student's terminal report sheet as a PDF. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ studentId: string }> }) {
  const { studentId } = await params;
  const ctx = await resolveApiTenant(req);
  if (!ctx) return apiError(404, "School not found.");
  if (!ctx.user) return apiError(401, "Please sign in to download report cards.");
  const db = await getDb();
  const schoolId = ctx.school.id;

  const student = (await db.select().from(s.students).where(and(eq(s.students.id, studentId), eq(s.students.schoolId, schoolId))).limit(1))[0];
  if (!student) return apiError(404, "Student not found.");

  const isAdmin = canAccessPortal(ctx.roles, "admin");
  let allowed = isAdmin;
  let includeUnpublished = isAdmin;

  if (!allowed && canAccessPortal(ctx.roles, "student")) {
    allowed = student.userId === ctx.user.id;
  }
  if (!allowed && canAccessPortal(ctx.roles, "parent")) {
    const rows = await db
      .select({ guardianId: s.guardians.id })
      .from(s.guardians)
      .innerJoin(s.studentGuardians, eq(s.studentGuardians.guardianId, s.guardians.id))
      .where(and(eq(s.guardians.schoolId, schoolId), eq(s.guardians.userId, ctx.user.id), eq(s.studentGuardians.studentId, student.id)))
      .limit(1);
    allowed = rows.length > 0;
  }
  if (!allowed && canAccessPortal(ctx.roles, "teacher")) {
    const { classSubjects, formArms } = await teacherAssignments(ctx);
    const armIds = new Set<string>([...classSubjects.map((c) => c.armId), ...formArms.map((a) => a.id)]);
    allowed = !!student.armId && armIds.has(student.armId);
    includeUnpublished = allowed;
  }
  if (!allowed) return apiError(403, "You do not have access to this student's report card.");

  const url = new URL(req.url);
  let termId = url.searchParams.get("termId") ?? "";
  if (!termId) {
    const term = await activeTerm(db, schoolId);
    termId = term?.id ?? "";
  }
  if (!termId) return apiError(400, "No term selected.");

  const report = await loadReportCard(db, schoolId, student.id, termId, { includeUnpublished });
  if (!report) {
    if (includeUnpublished) return apiError(404, "No result sheet exists for this student in the selected term yet.");
    return apiError(403, "This result has not been published yet.");
  }

  let verificationUrl = absoluteUrl(`/s/${ctx.school.slug}/check-result`);
  try {
    const origin = req.headers.get("origin");
    if (origin) verificationUrl = `${origin}/s/${ctx.school.slug}/check-result`;
  } catch {
    /* keep default */
  }

  const bytes = await buildReportCardPdf(report, { verificationUrl });
  const filename = safeFilename(`report-${report.student.admissionNumber}-${report.term.name}.pdf`);
  return pdfResponse(bytes, filename, "inline");
}
