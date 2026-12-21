"use server";

import { and, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { fail, formError, parseWith, succeed, type ActionState } from "@/lib/form";
import { assertPermission, getTenantContext, type TenantContext } from "@/lib/tenant";
import { canAccessPortal } from "@/lib/rbac";
import { discountSchema, expenseSchema, feeStructureSchema, invoiceSchema, manualPaymentSchema } from "@/lib/validation";
import { audit } from "@/lib/audit";
import { notify, sendEmail, emailLayout, absoluteUrl } from "@/lib/messaging";
import { formatMoney, randomToken } from "@/lib/utils";
import { defaultProvider, initPayment } from "@/lib/payments";
import { currentParentChildren } from "@/lib/portal-data";

async function financeCtx(slug: string): Promise<TenantContext> {
  const ctx = await getTenantContext(slug);
  if (!ctx) throw new Error("School not found.");
  if (!ctx.user || !canAccessPortal(ctx.roles, "admin")) throw new Error("You do not have access to the admin portal.");
  return ctx;
}

export async function createFeeStructureAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await financeCtx(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "fees:manage");
    const parsed = parseWith(feeStructureSchema, {
      termId: fd.get("termId"),
      level: fd.get("level"),
      name: fd.get("name"),
      amount: fd.get("amount"),
      isMandatory: fd.get("isMandatory") === "on" || fd.get("isMandatory") === "true",
    });
    if (!parsed.ok) return parsed.state;
    const db = await getDb();
    const term = (await db.select().from(s.terms).where(and(eq(s.terms.id, parsed.data.termId), eq(s.terms.schoolId, ctx.school.id))).limit(1))[0];
    if (!term) return fail("Term not found.");
    await db.insert(s.feeStructures).values({
      id: crypto.randomUUID(),
      schoolId: ctx.school.id,
      termId: term.id,
      level: parsed.data.level,
      name: parsed.data.name,
      amount: parsed.data.amount,
      isMandatory: parsed.data.isMandatory ?? true,
    });
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user!.id, actorRole: ctx.activeRole ?? "", action: "fee.created", resourceType: "fee_structure" });
    revalidatePath(`/s/${ctx.school.slug}/admin/fees`);
    return succeed("Fee item added.");
  } catch (err) {
    return formError(err);
  }
}

export async function deleteFeeStructureAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await financeCtx(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "fees:manage");
    const id = String(fd.get("id") ?? "");
    const db = await getDb();
    await db.delete(s.feeStructures).where(and(eq(s.feeStructures.id, id), eq(s.feeStructures.schoolId, ctx.school.id)));
    revalidatePath(`/s/${ctx.school.slug}/admin/fees`);
    return succeed("Fee item removed.");
  } catch (err) {
    return formError(err);
  }
}

/** Generate invoices for every active student in a term (skips students who already have one). */
export async function generateInvoicesAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await financeCtx(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "fees:manage");
    const termId = String(fd.get("termId") ?? "");
    const levelFilter = String(fd.get("level") ?? "");
    const dueDate = String(fd.get("dueDate") ?? "");
    if (!termId || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return fail("Select a term and a valid due date.");
    const db = await getDb();
    const term = (await db.select().from(s.terms).where(and(eq(s.terms.id, termId), eq(s.terms.schoolId, ctx.school.id))).limit(1))[0];
    if (!term) return fail("Term not found.");
    const fees = await db.select().from(s.feeStructures).where(and(eq(s.feeStructures.schoolId, ctx.school.id), eq(s.feeStructures.termId, termId)));
    if (!fees.length) return fail("Add fee items for this term before generating invoices.");
    const students = await db.select().from(s.students).where(and(eq(s.students.schoolId, ctx.school.id), eq(s.students.status, "active")));
    const discounts = await db.select().from(s.discounts).where(and(eq(s.discounts.schoolId, ctx.school.id), eq(s.discounts.isActive, true)));
    const existing = await db.select({ studentId: s.invoices.studentId }).from(s.invoices).where(and(eq(s.invoices.schoolId, ctx.school.id), eq(s.invoices.termId, termId)));
    const has = new Set(existing.map((r) => r.studentId));
    let created = 0;
    let skippedFees = 0;
    for (const st of students) {
      if (has.has(st.id)) continue;
      if (levelFilter && st.level !== levelFilter) continue;
      const items = fees.filter((f) => f.level === st.level && f.isMandatory).map((f) => ({ name: f.name, amount: f.amount }));
      if (!items.length) {
        skippedFees++;
        continue;
      }
      const subtotal = items.reduce((a, b) => a + b.amount, 0);
      // Apply automatic sibling discount if family has 3+ children (10%).
      let discount = 0;
      let appliedCode = "";
      const siblingCountRows = await db
        .select({ n: sql<number>`count(distinct ${s.studentGuardians.studentId})` })
        .from(s.studentGuardians)
        .where(
          inArray(
            s.studentGuardians.guardianId,
            db
              .select({ id: s.studentGuardians.guardianId })
              .from(s.studentGuardians)
              .where(eq(s.studentGuardians.studentId, st.id)),
          ),
        );
      const autoPercent = discounts.find((d) => d.type === "percent" && /sibling/i.test(d.name) && Number(siblingCountRows[0]?.n ?? 0) >= 3);
      if (autoPercent) {
        discount = Math.round((subtotal * autoPercent.value) / 100);
        appliedCode = autoPercent.name;
      }
      const year = new Date().getFullYear();
      const reference = `INV-${year}-${randomToken(3).toUpperCase()}`;
      const total = Math.max(0, subtotal - discount);
      await db.insert(s.invoices).values({
        id: crypto.randomUUID(),
        schoolId: ctx.school.id,
        studentId: st.id,
        termId,
        reference,
        itemsJson: appliedCode ? [...items, { name: appliedCode, amount: -discount }] : items,
        subtotal,
        discount,
        total,
        amountPaid: 0,
        status: total === 0 ? "paid" : "unpaid",
        dueDate,
        createdBy: ctx.user!.id,
      });
      created++;
    }
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user!.id, actorRole: ctx.activeRole ?? "", action: "invoices.generated", resourceType: "term", resourceId: termId, metadata: { created } });
    revalidatePath(`/s/${ctx.school.slug}/admin/fees`);
    revalidatePath(`/s/${ctx.school.slug}/admin/payments`);
    return succeed(`${created} invoice${created === 1 ? "" : "s"} generated${skippedFees ? `; ${skippedFees} students skipped (no mandatory fees for their level)` : ""}.${created ? " Parents can now pay online." : ""}`);
  } catch (err) {
    return formError(err);
  }
}

/** Apply a full or partial payment to an invoice and update its status. */
async function applyPaymentToInvoice(ctx: TenantContext, invoiceId: string, amount: number): Promise<{ invoice: typeof s.invoices.$inferSelect; paid: boolean } | null> {
  const db = await getDb();
  const inv = (await db.select().from(s.invoices).where(and(eq(s.invoices.id, invoiceId), eq(s.invoices.schoolId, ctx.school.id))).limit(1))[0];
  if (!inv) return null;
  const newPaid = Math.min(inv.total, inv.amountPaid + amount);
  const status = newPaid >= inv.total ? "paid" : newPaid > 0 ? "partial" : "unpaid";
  await db.update(s.invoices).set({ amountPaid: newPaid, status, updatedAt: new Date() }).where(eq(s.invoices.id, inv.id));
  return { invoice: { ...inv, amountPaid: newPaid, status: status as typeof inv.status }, paid: status === "paid" };
}

export async function recordManualPaymentAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await financeCtx(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "payments:record");
    const parsed = parseWith(manualPaymentSchema, {
      invoiceId: fd.get("invoiceId"),
      amount: fd.get("amount"),
      method: fd.get("method"),
      reference: fd.get("reference") ?? "",
      notes: fd.get("notes") ?? "",
    });
    if (!parsed.ok) return parsed.state;
    const d = parsed.data;
    const db = await getDb();
    const inv = (await db.select().from(s.invoices).where(and(eq(s.invoices.id, d.invoiceId), eq(s.invoices.schoolId, ctx.school.id))).limit(1))[0];
    if (!inv) return fail("Invoice not found.");
    if (inv.status === "paid") return fail("This invoice is already fully paid.");
    if (inv.status === "void") return fail("This invoice has been voided.");
    const outstanding = inv.total - inv.amountPaid;
    if (d.amount > outstanding) return fail(`Amount exceeds the outstanding balance of ${formatMoney(outstanding, ctx.school.currency)}.`, { amount: `Maximum ${outstanding}` });
    const paymentId = crypto.randomUUID();
    await db.insert(s.payments).values({
      id: paymentId,
      schoolId: ctx.school.id,
      invoiceId: inv.id,
      studentId: inv.studentId,
      amount: d.amount,
      method: d.method,
      reference: d.reference || `RCP-${new Date().getFullYear()}-${randomToken(3).toUpperCase()}`,
      status: "success",
      paidAt: new Date(),
      recordedBy: ctx.user!.id,
      notes: d.notes ?? "",
    });
    const res = await applyPaymentToInvoice(ctx, inv.id, d.amount);
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user!.id, actorRole: ctx.activeRole ?? "", action: "payment.recorded", resourceType: "payment", resourceId: paymentId, metadata: { invoiceId: inv.id, amount: d.amount, method: d.method } });
    // Notify guardians in-app.
    try {
      const sg = await db.select().from(s.studentGuardians).where(eq(s.studentGuardians.studentId, inv.studentId));
      const gs = sg.length ? await db.select().from(s.guardians).where(inArray(s.guardians.id, sg.map((x) => x.guardianId))) : [];
      for (const g of gs) {
        if (!g.userId) continue;
        await notify(db, {
          schoolId: ctx.school.id,
          userId: g.userId,
          title: `Payment received — ${formatMoney(d.amount, ctx.school.currency)}`,
          body: `Invoice ${inv.reference} is now ${res?.invoice.status === "paid" ? "fully paid" : "partially paid"}. Outstanding: ${formatMoney(Math.max(0, inv.total - (res?.invoice.amountPaid ?? 0)), ctx.school.currency)}.`,
          type: "payment",
          link: `/s/${ctx.school.slug}/parent/fees`,
        });
      }
    } catch (err) {
      console.error("[payment] notify failed", err);
    }
    revalidatePath(`/s/${ctx.school.slug}/admin/fees`);
    revalidatePath(`/s/${ctx.school.slug}/admin/payments`);
    revalidatePath(`/s/${ctx.school.slug}/parent/fees`);
    return succeed(res?.paid ? `Payment recorded. Invoice ${inv.reference} is fully paid.` : `Payment recorded. Outstanding balance: ${formatMoney(Math.max(0, inv.total - (res?.invoice.amountPaid ?? 0)), ctx.school.currency)}.`);
  } catch (err) {
    return formError(err);
  }
}

export async function createExpenseAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await financeCtx(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "fees:manage");
    const parsed = parseWith(expenseSchema, { category: fd.get("category"), description: fd.get("description"), amount: fd.get("amount"), date: fd.get("date") });
    if (!parsed.ok) return parsed.state;
    const db = await getDb();
    await db.insert(s.expenses).values({
      id: crypto.randomUUID(),
      schoolId: ctx.school.id,
      category: parsed.data.category,
      description: parsed.data.description,
      amount: parsed.data.amount,
      date: parsed.data.date,
      recordedBy: ctx.user!.id,
    });
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user!.id, actorRole: ctx.activeRole ?? "", action: "expense.recorded", resourceType: "expense", metadata: { amount: parsed.data.amount } });
    revalidatePath(`/s/${ctx.school.slug}/admin/expenses`);
    return succeed("Expense recorded.");
  } catch (err) {
    return formError(err);
  }
}

export async function saveDiscountAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await financeCtx(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "fees:manage");
    const parsed = parseWith(discountSchema, { name: fd.get("name"), type: fd.get("type"), value: fd.get("value"), code: fd.get("code") ?? "", description: fd.get("description") ?? "" });
    if (!parsed.ok) return parsed.state;
    const db = await getDb();
    await db.insert(s.discounts).values({
      id: crypto.randomUUID(),
      schoolId: ctx.school.id,
      name: parsed.data.name,
      type: parsed.data.type,
      value: parsed.data.value,
      code: parsed.data.code ?? "",
      description: parsed.data.description ?? "",
      isActive: true,
    });
    revalidatePath(`/s/${ctx.school.slug}/admin/fees`);
    return succeed("Discount rule added.");
  } catch (err) {
    return formError(err);
  }
}

export async function sendFeeRemindersAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await financeCtx(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "fees:read");
    const db = await getDb();
    const unpaid = await db.select().from(s.invoices).where(and(eq(s.invoices.schoolId, ctx.school.id), inArray(s.invoices.status, ["unpaid", "partial"])));
    let sent = 0;
    for (const inv of unpaid) {
      const st = (await db.select().from(s.students).where(eq(s.students.id, inv.studentId)).limit(1))[0];
      if (!st) continue;
      const sg = await db.select().from(s.studentGuardians).where(and(eq(s.studentGuardians.studentId, st.id), eq(s.studentGuardians.isPrimary, true)));
      const g = sg[0] ? (await db.select().from(s.guardians).where(eq(s.guardians.id, sg[0].guardianId)).limit(1))[0] : null;
      if (!g?.email) continue;
      const balance = inv.total - inv.amountPaid;
      const res = await sendEmail({
        to: g.email,
        subject: `Fee reminder — ${inv.reference} (${ctx.school.name})`,
        html: emailLayout(
          "Friendly fee reminder",
          `<p>Dear ${g.firstName} ${g.lastName},</p><p>This is a gentle reminder that invoice <strong>${inv.reference}</strong> for <strong>${st.firstName} ${st.lastName}</strong> has an outstanding balance of <strong>${formatMoney(balance, ctx.school.currency)}</strong>, due ${inv.dueDate}.</p><p>You can pay online or at the school bursary.</p>`,
          { label: "View fees in parent portal", url: absoluteUrl(`/s/${ctx.school.slug}/parent/fees`) },
        ),
      });
      if (res.ok) sent++;
    }
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user!.id, actorRole: ctx.activeRole ?? "", action: "fees.reminders_sent", metadata: { sent, unpaid: unpaid.length } });
    if (!unpaid.length) return succeed("No outstanding invoices — nothing to remind.");
    return succeed(`Reminders sent to ${sent} parent${sent === 1 ? "" : "s"} with outstanding invoices (${unpaid.length} unpaid/partial).`);
  } catch (err) {
    return formError(err);
  }
}

/**
 * Parent-initiated online payment for one of their children's invoices.
 * Creates a pending payment and hands off to the configured gateway (or the local mock checkout).
 */
export async function payInvoiceAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const slug = String(fd.get("slug") ?? "");
    const ctx = await getTenantContext(slug);
    if (!ctx?.user) return fail("Please sign in again.");
    if (!canAccessPortal(ctx.roles, "parent")) return fail("Parent access is required to pay fees online.");
    const invoiceId = String(fd.get("invoiceId") ?? "");
    const amount = Number(fd.get("amount"));
    if (!invoiceId) return fail("Invoice is missing.");
    if (!Number.isFinite(amount) || !Number.isInteger(amount) || amount < 1) {
      return fail("Enter a valid amount.", { amount: "Enter an amount greater than zero." });
    }
    const db = await getDb();
    const inv = (await db.select().from(s.invoices).where(and(eq(s.invoices.id, invoiceId), eq(s.invoices.schoolId, ctx.school.id))).limit(1))[0];
    if (!inv) return fail("Invoice not found.");
    if (inv.status === "void") return fail("This invoice has been voided. Contact the school office.");
    const balance = inv.total - inv.amountPaid;
    if (balance <= 0) return fail("This invoice is already fully paid.");
    const children = await currentParentChildren(ctx);
    if (!children.some((c) => c.student.id === inv.studentId)) return fail("You can only pay invoices for your own children.");
    if (amount > balance) return fail(`You can pay at most ${formatMoney(balance, ctx.school.currency)}.`, { amount: "Amount exceeds the outstanding balance." });

    const provider = defaultProvider();
    const method = provider === "paystack" ? "paystack" : provider === "flutterwave" ? "flutterwave" : "card";
    const reference = `PAY-${randomToken(6).toUpperCase()}`;
    const student = (await db.select().from(s.students).where(eq(s.students.id, inv.studentId)).limit(1))[0];
    await db.insert(s.payments).values({
      id: crypto.randomUUID(),
      schoolId: ctx.school.id,
      invoiceId: inv.id,
      studentId: inv.studentId,
      amount,
      method,
      reference,
      status: "pending",
      notes: `Online payment initiated by parent for ${student ? `${student.firstName} ${student.lastName}` : inv.reference}`,
    });
    const callbackPath = provider === "mock" ? "/api/payments/mock/complete" : "/api/payments/callback";
    const init = await initPayment({
      provider,
      amount,
      email: ctx.user.email,
      reference,
      callbackUrl: provider === "mock" ? callbackPath : absoluteUrl(callbackPath),
      metadata: { schoolId: ctx.school.id, invoiceId: inv.id, studentId: inv.studentId },
    });
    if (!init.ok || !init.authorizationUrl) {
      await db.update(s.payments).set({ status: "failed", notes: `Gateway error: ${init.error ?? "unable to start checkout"}` }).where(and(eq(s.payments.schoolId, ctx.school.id), eq(s.payments.reference, reference)));
      return fail(init.error ?? "Unable to start checkout. Please try again or pay at the school bursary.");
    }
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user.id, actorRole: ctx.activeRole ?? "parent", action: "payment.initiated", resourceType: "invoice", resourceId: inv.id, metadata: { reference, amount, provider } });
    return succeed(`Redirecting to secure checkout for ${formatMoney(amount, ctx.school.currency)}…`, init.authorizationUrl);
  } catch (err) {
    return formError(err);
  }
}
