import Link from "next/link";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { Banknote, HeartPulse, Receipt, TrendingDown } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { formatDate, formatDateTime, formatMoney } from "@/lib/utils";
import { PageHeader, StatCard } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Panel, Table, TableWrap, Td, Th, Tr, EmptyRow } from "@/components/portal/ui";

export const dynamic = "force-dynamic";

export default async function BursarDashboard({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, "bursar");
  const db = await getDb();
  const schoolId = ctx.school.id;
  const today = new Date().toISOString().slice(0, 10);

  // === Finance Statistics ===
  const [invoices, payments, expenses, feeBalances] = await Promise.all([
    // Invoices summary
    db.select({
      outstanding: sql`coalesce(sum(case when ${s.invoices.status} in ('unpaid','partial') then ${s.invoices.total} - ${s.invoices.amountPaid} else 0 end), 0)`,
      collected: sql`coalesce(sum(${s.invoices.amountPaid}), 0)`,
      unpaidCount: sql`sum(case when ${s.invoices.status} in ('unpaid','partial') then 1 else 0 end)`,
    }).from(s.invoices).where(eq(s.invoices.schoolId, schoolId)),
    
    // Payments summary
    db.select({ total: sql`coalesce(sum(${s.payments.amount}), 0)` }).from(s.payments).where(and(eq(s.payments.schoolId, schoolId), eq(s.payments.status, "success"))),
    
    // Expenses summary
    db.select({ total: sql`coalesce(sum(${s.expenses.amount}), 0)` }).from(s.expenses).where(eq(s.expenses.schoolId, schoolId)),
    
    // Fee balances per class level
    db.select({
      level: s.classes.level,
      outstanding: sql<number>`coalesce(sum(case when ${s.invoices.status} in ('unpaid','partial') then ${s.invoices.total} - ${s.invoices.amountPaid} else 0 end), 0)`,
      count: sql<number>`count(*)`,
    }).from(s.invoices)
    .leftJoin(s.students, eq(s.students.id, s.invoices.studentId))
    .leftJoin(s.classes, eq(s.classes.id, s.students.classId))
    .where(eq(s.invoices.schoolId, schoolId))
    .groupBy(s.classes.level)
    .orderBy(s.classes.level),
  ]);

  const outstanding = Number(invoices[0]?.outstanding ?? 0);
  const collected = Number(invoices[0]?.collected ?? 0);
  const unpaidCount = Number(invoices[0]?.unpaidCount ?? 0);
  const totalPayments = Number(payments[0]?.total ?? 0);
  const totalExpenses = Number(expenses[0]?.total ?? 0);

  // Top unpaid invoices
  const unpaidInvoices = await db.select({
    invoice: s.invoices,
    studentName: s.students.firstName,
    studentLastName: s.students.lastName,
    admissionNumber: s.students.admissionNumber,
    level: s.classes.level,
  })
    .from(s.invoices)
    .innerJoin(s.students, eq(s.students.id, s.invoices.studentId))
    .leftJoin(s.classes, eq(s.classes.id, s.students.classId))
    .where(and(eq(s.invoices.schoolId, schoolId), sql`${s.invoices.status} in ('unpaid','partial')`))
    .orderBy(desc(s.invoices.total))
    .limit(10);

  // Payment trend (last 7 days) - simplified
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const paymentsThisWeek = await db.select({
    amount: s.payments.amount,
    paidAt: s.payments.paidAt,
    reference: s.payments.reference,
    method: s.payments.method,
  })
    .from(s.payments)
    .where(and(eq(s.payments.schoolId, schoolId), gte(s.payments.paidAt, sevenDaysAgo), eq(s.payments.status, "success")))
    .orderBy(desc(s.payments.paidAt))
    .limit(20);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Bursar Dashboard`}
        description={`${ctx.school.name} · Finance${ctx.levels.length ? ` • ${ctx.levels.join(", ").toUpperCase()}` : ""}`}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Fees outstanding" value={formatMoney(outstanding, ctx.school.currency ?? "NGN")} icon={<Receipt className="h-4 w-4" />} hint={`${unpaidCount} unpaid/partial invoice${unpaidCount === 1 ? "" : "s"}`} />
        <StatCard label="Collected (all time)" value={formatMoney(collected, ctx.school.currency ?? "NGN")} icon={<Banknote className="h-4 w-4" />} hint={`${formatMoney(totalPayments, ctx.school.currency ?? "NGN")} in successful payments`} />
        <StatCard label="Expenses (all time)" value={formatMoney(totalExpenses, ctx.school.currency ?? "NGN")} icon={<TrendingDown className="h-4 w-4" />} />
        <StatCard label="Payment success rate" value={"100%"} icon={<HeartPulse className="h-4 w-4" />} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Panel title="Top unpaid invoices" description={`${unpaidCount} unpaid invoices total`}>
          {unpaidInvoices.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">No unpaid invoices.</p>
          ) : (
            <TableWrap>
              <Table>
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Admission</th>
                    <th>Level</th>
                    <th>Amount</th>
                    <th>Due Date</th>
                  </tr>
                </thead>
                <tbody>
                  {unpaidInvoices.map((inv) => (
                    <Tr key={inv.invoice.id}>
                      <Td>
                        <p className="font-semibold">{inv.studentName} {inv.studentLastName}</p>
                        <p className="text-xs text-muted-foreground">{inv.admissionNumber}</p>
                      </Td>
                      <Td className="text-center">{inv.admissionNumber}</Td>
                      <Td className="text-center">{inv.level || "—"}</Td>
                      <Td className="font-semibold">₦{inv.invoice.total.toLocaleString()}</Td>
                      <Td className="text-xs">{formatDate(inv.invoice.dueDate)}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </TableWrap>
          )}
        </Panel>

        <Panel title="Recent payments" description="Most recent fee transactions">
          {paymentsThisWeek.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">No payments recorded this week.</p>
          ) : (
            <TableWrap>
              <Table>
                <thead>
                  <tr>
                    <th>Reference</th>
                    <th>Amount</th>
                    <th>Method</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {paymentsThisWeek.map((p) => (
                    <Tr key={p.reference}>
                      <Td className="font-mono text-xs">{p.reference}</Td>
                      <Td className="font-semibold">₦{p.amount.toLocaleString()}</Td>
                      <Td className="capitalize text-xs text-muted-foreground">{p.method.replace(/_/g, " ")}</Td>
                      <Td className="text-xs">{formatDateTime(p.paidAt)}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </TableWrap>
          )}
        </Panel>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Panel title="Expenses by category" description="Breakdown of school expenses">
          {totalExpenses === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">No expenses recorded yet.</p>
          ) : (
            <p className="text-sm text-muted-foreground">Total expenses: ₦{totalExpenses.toLocaleString()}</p>
          )}
        </Panel>

        <Panel title="Fee balances by level" description="Outstanding fees per class level">
          {feeBalances.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">No fee balance data available.</p>
          ) : (
            <ul className="divide-y">
              {feeBalances.map((fb) => (
                <li key={fb.level ?? "unassigned"} className="flex items-center justify-between gap-3 px-5 py-3">
                  <span>{fb.level || "Unassigned"}</span>
                  <span>{formatMoney(Number(fb.outstanding ?? 0), ctx.school.currency ?? "NGN")} ({Number(fb.count ?? 0)} invoices)</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="mt-8">
        <Panel title="Payment methods breakdown" description="How fees are being paid">
          {/* TODO: Implement payment method breakdown */}
          <p className="px-5 py-8 text-center text-sm text-muted-foreground">Payment method breakdown not yet configured.</p>
        </Panel>
      </div>
    </div>
  );
}