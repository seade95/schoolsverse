import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { PageHeader } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { EmptyRow, Panel, Pill, Table, TableWrap, Td, Th, Tr, statusTone, pretty } from "@/components/portal/ui";
import { formatDate, formatMoney } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminPaymentsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await requirePortal(slug, "admin");
  const db = await getDb();
  const currency = ctx.school.currency || "NGN";
  const statuses = ["success", "pending", "failed", "refunded", "awaiting_approval"];
  const status = statuses.includes(sp.status ?? "") ? (sp.status as string) : "";

  const where = status
    ? and(eq(s.payments.schoolId, ctx.school.id), eq(s.payments.status, status as "success"))
    : eq(s.payments.schoolId, ctx.school.id);
  const rows = await db
    .select({ p: s.payments, firstName: s.students.firstName, lastName: s.students.lastName, admissionNumber: s.students.admissionNumber, invoiceRef: s.invoices.reference })
    .from(s.payments)
    .innerJoin(s.students, eq(s.students.id, s.payments.studentId))
    .leftJoin(s.invoices, eq(s.invoices.id, s.payments.invoiceId))
    .where(where)
    .orderBy(desc(s.payments.createdAt))
    .limit(400);

  const successful = rows.filter((r) => r.p.status === "success");
  const total = successful.reduce((a, r) => a + r.p.amount, 0);
  const byMethod = new Map<string, number>();
  for (const r of successful) byMethod.set(r.p.method, (byMethod.get(r.p.method) ?? 0) + r.p.amount);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments"
        description={`${rows.length} transaction${rows.length === 1 ? "" : "s"} shown · ${formatMoney(total, currency)} successful`}
        actions={
          <Button asChild variant="outline" size="sm">
            <a href="/api/export/payments">Export CSV</a>
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Link href={`/s/${slug}/admin/payments`} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${!status ? "bg-[rgb(var(--brand))] text-[rgb(var(--brand-foreground))]" : "hover:bg-lightgreen-50"}`}>
          All
        </Link>
        {statuses.map((st) => (
          <Link key={st} href={`/s/${slug}/admin/payments?status=${st}`} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${status === st ? "bg-[rgb(var(--brand))] text-[rgb(var(--brand-foreground))]" : "hover:bg-lightgreen-50"}`}>
            {pretty(st)}
          </Link>
        ))}
        {Array.from(byMethod.entries()).map(([m, amt]) => (
          <span key={m} className="ml-auto text-xs text-muted-foreground">
            {pretty(m)}: <strong className="text-foreground">{formatMoney(amt, currency)}</strong>
          </span>
        ))}
      </div>

      <Panel title="Transactions">
        <TableWrap>
          <Table>
            <thead>
              <tr><Th>Date</Th><Th>Reference</Th><Th>Student</Th><Th>Invoice</Th><Th>Amount</Th><Th>Method</Th><Th>Status</Th><Th>Receipt</Th></tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <EmptyRow colSpan={8}>No payments found for this filter.</EmptyRow>
              ) : (
                rows.map(({ p, firstName, lastName, admissionNumber, invoiceRef }) => (
                  <Tr key={p.id}>
                    <Td className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(p.paidAt ?? p.createdAt)}</Td>
                    <Td className="font-mono text-xs">{p.reference}</Td>
                    <Td>
                      <p className="font-semibold">{lastName} {firstName}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">{admissionNumber}</p>
                    </Td>
                    <Td className="font-mono text-xs">{invoiceRef ?? "—"}</Td>
                    <Td className="font-semibold">{formatMoney(p.amount, currency)}</Td>
                    <Td className="capitalize">{pretty(p.method)}</Td>
                    <Td><Pill tone={statusTone(p.status)}>{pretty(p.status)}</Pill></Td>
                    <Td>
                      {p.status === "success" ? (
                        <Button asChild variant="outline" size="sm">
                          <a href={`/api/receipts/${p.id}/pdf`} target="_blank" rel="noreferrer">Printable receipt</a>
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </Td>
                  </Tr>
                ))
              )}
            </tbody>
          </Table>
        </TableWrap>
      </Panel>
    </div>
  );
}
