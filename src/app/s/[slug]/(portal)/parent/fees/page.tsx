import Link from "next/link";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { CheckCircle2, CreditCard, Receipt, ShieldCheck, Wallet } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { currentParentChildren } from "@/lib/portal-data";
import { payInvoiceAction } from "@/actions/finance";
import { PageHeader, StatCard } from "@/components/ui/misc";
import { Field, Input } from "@/components/ui/fields";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Panel, Pill, statusTone, pretty } from "@/components/portal/ui";
import { formatDate, formatDateTime, formatMoney } from "@/lib/utils";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function ParentFeesPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ child?: string; paid?: string; failed?: string; ref?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await requirePortal(slug, "parent");
  const db = await getDb();
  const schoolId = ctx.school.id;
  const currency = ctx.school.currency;
  const children = await currentParentChildren(ctx);
  const childIds = children.map((c) => c.student.id);
  const childFilter = sp.child && childIds.includes(sp.child) ? sp.child : "";
  const base = `/s/${slug}/parent/fees`;

  const [invoices, payments] = childIds.length
    ? await Promise.all([
        db
          .select({ inv: s.invoices, termName: s.terms.name, firstName: s.students.firstName, lastName: s.students.lastName })
          .from(s.invoices)
          .innerJoin(s.terms, eq(s.terms.id, s.invoices.termId))
          .innerJoin(s.students, eq(s.students.id, s.invoices.studentId))
          .where(and(eq(s.invoices.schoolId, schoolId), inArray(s.invoices.studentId, childIds)))
          .orderBy(desc(s.invoices.createdAt)),
        db
          .select({ p: s.payments, invReference: s.invoices.reference, firstName: s.students.firstName, lastName: s.students.lastName })
          .from(s.payments)
          .innerJoin(s.invoices, eq(s.invoices.id, s.payments.invoiceId))
          .innerJoin(s.students, eq(s.students.id, s.payments.studentId))
          .where(and(eq(s.payments.schoolId, schoolId), inArray(s.payments.studentId, childIds)))
          .orderBy(desc(s.payments.createdAt))
          .limit(40),
      ])
    : [[], []];

  const visibleInvoices = childFilter ? invoices.filter((x) => x.inv.studentId === childFilter) : invoices;
  const openInvoices = invoices.filter((x) => x.inv.status === "unpaid" || x.inv.status === "partial");
  const outstanding = openInvoices.reduce((sum, x) => sum + (x.inv.total - x.inv.amountPaid), 0);
  const paidTotal = payments.filter((x) => x.p.status === "success").reduce((sum, x) => sum + x.p.amount, 0);
  const childName = (id: string) => {
    const c = children.find((x) => x.student.id === id);
    return c ? `${c.student.firstName} ${c.student.lastName}` : "Student";
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fees & payments"
        description="View invoices for your children, pay securely online, and keep every receipt in one place."
        actions={
          children.length > 1 ? (
            <div className="flex flex-wrap gap-2">
              <Link href={base} className={cn("rounded-full border px-3 py-1.5 text-xs font-semibold", !childFilter ? "bg-[hsl(var(--brand))] text-[hsl(var(--brand-foreground))]" : "hover:bg-muted")}>All children</Link>
              {children.map(({ student }) => (
                <Link key={student.id} href={`${base}?child=${student.id}`} className={cn("rounded-full border px-3 py-1.5 text-xs font-semibold", childFilter === student.id ? "bg-[hsl(var(--brand))] text-[hsl(var(--brand-foreground))]" : "hover:bg-muted")}>
                  {student.firstName}
                </Link>
              ))}
            </div>
          ) : null
        }
      />

      {sp.paid === "1" ? (
        <div role="status" className="flex items-start gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-200">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-bold">Payment received — thank you!</p>
            <p className="text-xs">Your payment{sp.ref ? ` (ref ${sp.ref})` : ""} has been confirmed and your invoice balance has been updated below.</p>
          </div>
        </div>
      ) : null}
      {sp.failed === "1" ? (
        <div role="alert" className="rounded-2xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-200">
          Your payment{sp.ref ? ` (ref ${sp.ref})` : ""} could not be confirmed. If you were debited, please contact the school bursary with your receipt.
        </div>
      ) : null}

      {children.length === 0 ? (
        <Panel><p className="px-5 py-10 text-center text-sm text-muted-foreground">No children are linked to your account yet. Please contact the school office.</p></Panel>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Outstanding balance" value={formatMoney(outstanding, currency)} icon={<Wallet className="h-4 w-4" />} hint={`${openInvoices.length} open invoice${openInvoices.length === 1 ? "" : "s"}`} />
            <StatCard label="Total paid online & offline" value={formatMoney(paidTotal, currency)} icon={<CreditCard className="h-4 w-4" />} hint={`${payments.filter((x) => x.p.status === "success").length} successful payment${payments.filter((x) => x.p.status === "success").length === 1 ? "" : "s"}`} />
            <StatCard label="Invoices" value={invoices.length} icon={<Receipt className="h-4 w-4" />} hint={`${invoices.filter((x) => x.inv.status === "paid").length} fully paid`} />
          </div>

          <Panel title="Invoices" description="Outstanding invoices can be paid in full or in part online">
            {visibleInvoices.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-muted-foreground">No invoices have been issued yet.</p>
            ) : (
              <ul className="divide-y">
                {visibleInvoices.map(({ inv, termName, firstName, lastName }) => {
                  const balance = Math.max(0, inv.total - inv.amountPaid);
                  const payable = inv.status === "unpaid" || inv.status === "partial";
                  return (
                    <li key={inv.id} className="px-5 py-4">
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-center gap-2 text-sm font-bold">
                            {firstName} {lastName}
                            <span className="font-mono text-xs font-normal text-muted-foreground">· {inv.reference}</span>
                            <Pill tone={statusTone(inv.status)}>{pretty(inv.status)}</Pill>
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">{termName} · due {formatDate(inv.dueDate)} · total {formatMoney(inv.total, currency)} · paid {formatMoney(inv.amountPaid, currency)}</p>
                          <ul className="mt-2 flex flex-wrap gap-1.5">
                            {(inv.itemsJson ?? []).map((it, i) => (
                              <li key={i} className="rounded-full bg-muted px-2.5 py-0.5 text-[11px]">{it.name} — {formatMoney(it.amount, currency)}</li>
                            ))}
                            {inv.discount > 0 ? <li className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] text-emerald-700 dark:text-emerald-300">Discount — {formatMoney(inv.discount, currency)}</li> : null}
                          </ul>
                        </div>
                        <div className="shrink-0 lg:w-72">
                          {payable ? (
                            <ActionForm action={payInvoiceAction} className="space-y-2 rounded-xl border bg-muted/20 p-3">
                              <input type="hidden" name="slug" value={slug} />
                              <input type="hidden" name="invoiceId" value={inv.id} />
                              <p className="text-xs font-semibold">Balance due: <span className="text-base font-extrabold text-rose-600">{formatMoney(balance, currency)}</span></p>
                              <Field label="Amount to pay" hint={`Max ${formatMoney(balance, currency)}`}>
                                <Input type="number" name="amount" min={1} max={balance} defaultValue={balance} required className="h-9" />
                              </Field>
                              <SubmitButton variant="brand" size="sm" className="w-full"><ShieldCheck /> Pay securely</SubmitButton>
                              <p className="text-center text-[10px] text-muted-foreground">Secured checkout · card, transfer or USSD</p>
                            </ActionForm>
                          ) : (
                            <p className="rounded-xl border bg-muted/20 p-3 text-xs text-muted-foreground">
                              {inv.status === "paid" ? "This invoice is fully paid. Thank you." : "This invoice has been voided."}
                            </p>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

          <Panel title="Payment history" description="All payments recorded on your children's invoices">
            {payments.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-muted-foreground">No payments recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead>
                    <tr className="bg-muted/50 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      <th className="px-4 py-2.5">Date</th>
                      <th className="px-4 py-2.5">Student</th>
                      <th className="px-4 py-2.5">Invoice</th>
                      <th className="px-4 py-2.5">Method</th>
                      <th className="px-4 py-2.5">Reference</th>
                      <th className="px-4 py-2.5 text-right">Amount</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5">Receipt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map(({ p, invReference, firstName, lastName }) => (
                      <tr key={p.id} className="border-t">
                        <td className="px-4 py-2.5 text-xs text-muted-foreground">{formatDateTime(p.paidAt ?? p.createdAt)}</td>
                        <td className="px-4 py-2.5 font-semibold">{firstName} {lastName}</td>
                        <td className="px-4 py-2.5 font-mono text-xs">{invReference}</td>
                        <td className="px-4 py-2.5 capitalize">{pretty(p.method)}</td>
                        <td className="px-4 py-2.5 font-mono text-xs">{p.reference}</td>
                        <td className="px-4 py-2.5 text-right font-bold">{formatMoney(p.amount, currency)}</td>
                        <td className="px-4 py-2.5"><Pill tone={statusTone(p.status)}>{pretty(p.status)}</Pill></td>
                        <td className="px-4 py-2.5">
                          {p.status === "success" ? (
                            <a href={`/api/receipts/${p.id}/pdf`} target="_blank" rel="noreferrer" className="text-xs font-bold text-[hsl(var(--brand))] hover:underline">Download</a>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          {childFilter ? <p className="text-xs text-muted-foreground">Showing invoices for {childName(childFilter)}.</p> : null}
        </>
      )}
    </div>
  );
}
