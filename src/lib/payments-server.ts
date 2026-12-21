import { and, eq, inArray } from "drizzle-orm";
import type { AppDb } from "@/db";
import * as s from "@/db/schema";
import { notify } from "@/lib/messaging";
import { formatMoney } from "@/lib/utils";

/** Mark a pending payment as successful, update its invoice, audit and notify guardians. */
export async function completePaymentByReference(db: AppDb, reference: string, providerRef?: string): Promise<{ ok: boolean; message: string; slug?: string; invoiceId?: string }> {
  const payment = (await db.select().from(s.payments).where(eq(s.payments.reference, reference)).limit(1))[0];
  if (!payment) return { ok: false, message: "Payment not found." };
  if (payment.status === "success") return { ok: true, message: "Payment already processed.", invoiceId: payment.invoiceId };
  const school = (await db.select().from(s.schools).where(eq(s.schools.id, payment.schoolId)).limit(1))[0];
  if (!school) return { ok: false, message: "School not found." };
  const inv = (await db.select().from(s.invoices).where(and(eq(s.invoices.id, payment.invoiceId), eq(s.invoices.schoolId, payment.schoolId))).limit(1))[0];
  if (!inv) return { ok: false, message: "Invoice not found." };
  const now = new Date();
  await db.update(s.payments).set({ status: "success", paidAt: now, providerRef: providerRef ?? payment.providerRef ?? payment.method }).where(eq(s.payments.id, payment.id));
  const newPaid = Math.min(inv.total, inv.amountPaid + payment.amount);
  const status = newPaid >= inv.total ? "paid" : newPaid > 0 ? "partial" : "unpaid";
  await db.update(s.invoices).set({ amountPaid: newPaid, status, updatedAt: now }).where(eq(s.invoices.id, inv.id));
  await db.insert(s.auditLogs).values({
    schoolId: school.id,
    actorUserId: null,
    actorRole: "payment_gateway",
    action: "payment.completed",
    resourceType: "payment",
    resourceId: payment.id,
    metadataJson: { reference, amount: payment.amount, invoiceId: inv.id },
    ip: "",
    userAgent: "",
  });
  try {
    const st = (await db.select().from(s.students).where(eq(s.students.id, inv.studentId)).limit(1))[0];
    const sg = await db.select().from(s.studentGuardians).where(eq(s.studentGuardians.studentId, inv.studentId));
    if (sg.length) {
      const gs = await db.select().from(s.guardians).where(inArray(s.guardians.id, sg.map((g) => g.guardianId)));
      for (const g of gs) {
        if (!g.userId) continue;
        await notify(db, {
          schoolId: school.id,
          userId: g.userId,
          title: `Payment confirmed — ${formatMoney(payment.amount, school.currency)}`,
          body: `We received your payment for invoice ${inv.reference}${st ? ` (${st.firstName} ${st.lastName})` : ""}. ${status === "paid" ? "The invoice is now fully paid." : `Outstanding balance: ${formatMoney(Math.max(0, inv.total - newPaid), school.currency)}.`}`,
          type: "payment",
          link: `/s/${school.slug}/parent/fees`,
        });
      }
    }
  } catch (err) {
    console.error("[payments] notify failed", err);
  }
  return { ok: true, message: "Payment confirmed.", slug: school.slug, invoiceId: inv.id };
}

/** Idempotently store a gateway webhook event. Returns false if already processed. */
export async function recordWebhookEvent(db: AppDb, provider: string, eventId: string, payload: unknown): Promise<boolean> {
  const existing = (await db.select().from(s.paymentWebhookEvents).where(and(eq(s.paymentWebhookEvents.provider, provider), eq(s.paymentWebhookEvents.eventId, eventId))).limit(1))[0];
  if (existing?.processedAt) return false;
  if (!existing) {
    await db.insert(s.paymentWebhookEvents).values({ id: crypto.randomUUID(), provider, eventId, payloadJson: JSON.stringify(payload ?? {}), processedAt: new Date() });
  }
  return true;
}
