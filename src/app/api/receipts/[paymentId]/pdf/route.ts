import { and, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { apiError, pdfResponse, resolveApiTenant, safeFilename } from "@/lib/api";
import { canAccessPortal } from "@/lib/rbac";
import { buildReceiptPdf } from "@/lib/pdf";

export const dynamic = "force-dynamic";

/** Printable payment receipt PDF for a single payment record. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ paymentId: string }> }) {
  const { paymentId } = await params;
  const ctx = await resolveApiTenant(req);
  if (!ctx) return apiError(404, "School not found.");
  if (!ctx.user) return apiError(401, "Please sign in to download receipts.");
  const db = await getDb();
  const schoolId = ctx.school.id;

  const payment = (await db.select().from(s.payments).where(and(eq(s.payments.id, paymentId), eq(s.payments.schoolId, schoolId))).limit(1))[0];
  if (!payment) return apiError(404, "Payment not found.");

  const isAdmin = canAccessPortal(ctx.roles, "admin");
  let allowed = isAdmin;
  if (!allowed && canAccessPortal(ctx.roles, "student")) {
    const st = (await db.select({ userId: s.students.userId }).from(s.students).where(eq(s.students.id, payment.studentId)).limit(1))[0];
    allowed = !!st?.userId && st.userId === ctx.user.id;
  }
  if (!allowed && canAccessPortal(ctx.roles, "parent")) {
    const rows = await db
      .select({ guardianId: s.guardians.id })
      .from(s.guardians)
      .innerJoin(s.studentGuardians, eq(s.studentGuardians.guardianId, s.guardians.id))
      .where(and(eq(s.guardians.schoolId, schoolId), eq(s.guardians.userId, ctx.user.id), eq(s.studentGuardians.studentId, payment.studentId)))
      .limit(1);
    allowed = rows.length > 0;
  }
  if (!allowed) return apiError(403, "You do not have access to this receipt.");

  const [invoice, student] = await Promise.all([
    db.select().from(s.invoices).where(and(eq(s.invoices.id, payment.invoiceId), eq(s.invoices.schoolId, schoolId))).limit(1).then((r) => r[0]),
    db.select().from(s.students).where(and(eq(s.students.id, payment.studentId), eq(s.students.schoolId, schoolId))).limit(1).then((r) => r[0]),
  ]);
  if (!invoice || !student) return apiError(404, "Invoice or student record not found.");

  const [termRow, armRow, guardianRow] = await Promise.all([
    db
      .select({ termName: s.terms.name, sessionName: s.academicSessions.name })
      .from(s.terms)
      .innerJoin(s.academicSessions, eq(s.academicSessions.id, s.terms.sessionId))
      .where(eq(s.terms.id, invoice.termId))
      .limit(1)
      .then((r) => r[0]),
    student.armId
      ? db
          .select({ armName: s.arms.name, className: s.classes.name })
          .from(s.arms)
          .innerJoin(s.classes, eq(s.classes.id, s.arms.classId))
          .where(eq(s.arms.id, student.armId))
          .limit(1)
          .then((r) => r[0])
      : Promise.resolve(undefined),
    db
      .select({ firstName: s.guardians.firstName, lastName: s.guardians.lastName })
      .from(s.studentGuardians)
      .innerJoin(s.guardians, eq(s.guardians.id, s.studentGuardians.guardianId))
      .where(and(eq(s.studentGuardians.studentId, student.id), eq(s.studentGuardians.isPrimary, true)))
      .limit(1)
      .then((r) => r[0]),
  ]);

  const bytes = await buildReceiptPdf({
    school: {
      name: ctx.school.name,
      address: ctx.school.address,
      city: ctx.school.city,
      state: ctx.school.state,
      phone: ctx.school.phone,
      email: ctx.school.email,
      primaryColor: ctx.school.primaryColor,
      currency: ctx.school.currency,
      motto: ctx.school.motto,
    },
    payment: {
      id: payment.id,
      reference: payment.reference,
      amount: payment.amount,
      method: payment.method,
      status: payment.status,
      paidAt: payment.paidAt,
      createdAt: payment.createdAt,
      recordedBy: payment.recordedBy,
      notes: payment.notes,
      providerRef: payment.providerRef,
    },
    invoice: {
      reference: invoice.reference,
      items: (invoice.itemsJson ?? []) as { name: string; amount: number }[],
      subtotal: invoice.subtotal,
      discount: invoice.discount,
      total: invoice.total,
      amountPaid: invoice.amountPaid,
      dueDate: invoice.dueDate,
    },
    student: {
      name: `${student.firstName} ${student.lastName}`,
      admissionNumber: student.admissionNumber,
      className: armRow ? `${armRow.className} ${armRow.armName}` : student.level.toUpperCase(),
    },
    termName: termRow ? `${termRow.sessionName} - ${termRow.termName}` : "School fees",
    guardianName: guardianRow ? `${guardianRow.firstName} ${guardianRow.lastName}` : undefined,
  });

  const filename = safeFilename(`receipt-${payment.reference}.pdf`);
  return pdfResponse(bytes, filename, "inline");
}
