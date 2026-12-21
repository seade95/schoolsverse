import { desc, eq } from "drizzle-orm";
import { Plus, TrendingDown } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { createExpenseAction } from "@/actions/finance";
import { PageHeader } from "@/components/ui/misc";
import { Field, Input, Select } from "@/components/ui/fields";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Collapsible, EmptyRow, Panel, Table, TableWrap, Td, Th, Tr } from "@/components/portal/ui";
import { formatDate, formatMoney } from "@/lib/utils";

export const dynamic = "force-dynamic";

const CATEGORIES = ["Salaries", "Utilities", "Rent", "Maintenance", "Transport", "Teaching materials", "Feeding", "Events", "ICT", "Other"];

export default async function AdminExpensesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, "admin");
  const db = await getDb();
  const currency = ctx.school.currency || "NGN";
  const rows = await db.select().from(s.expenses).where(eq(s.expenses.schoolId, ctx.school.id)).orderBy(desc(s.expenses.date), desc(s.expenses.createdAt)).limit(400);
  const total = rows.reduce((a, r) => a + r.amount, 0);
  const byCat = new Map<string, number>();
  for (const r of rows) byCat.set(r.category, (byCat.get(r.category) ?? 0) + r.amount);
  const topCats = Array.from(byCat.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const canManage = ctx.can("fees:manage");

  return (
    <div className="space-y-6">
      <PageHeader title="Expenses" description={`${rows.length} expense record${rows.length === 1 ? "" : "s"} · ${formatMoney(total, currency)} total`} />

      {topCats.length ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {topCats.map(([cat, amt]) => (
            <div key={cat} className="sv-card p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{cat}</p>
              <p className="mt-1 text-lg font-extrabold">{formatMoney(amt, currency)}</p>
              <p className="text-[11px] text-muted-foreground">{total ? Math.round((amt / total) * 100) : 0}% of spend</p>
            </div>
          ))}
        </div>
      ) : null}

      {canManage ? (
        <Collapsible summary={<span className="inline-flex items-center gap-2"><Plus className="h-4 w-4" /> Record an expense</span>}>
          <ActionForm action={createExpenseAction} resetOnSuccess>
            <input type="hidden" name="slug" value={slug} />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Category" required>
                <Select name="category" required defaultValue="">
                  <option value="" disabled>Select…</option>
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Description" required className="sm:col-span-2"><Input name="description" required placeholder="Diesel for generator — November" /></Field>
              <Field label="Amount (₦)" required><Input type="number" name="amount" min={1} required /></Field>
              <Field label="Date" required><Input type="date" name="date" required defaultValue={new Date().toISOString().slice(0, 10)} /></Field>
            </div>
            <SubmitButton variant="brand"><TrendingDown /> Save expense</SubmitButton>
          </ActionForm>
        </Collapsible>
      ) : null}

      <Panel title="Expense ledger">
        <TableWrap>
          <Table>
            <thead><tr><Th>Date</Th><Th>Category</Th><Th>Description</Th><Th>Amount</Th></tr></thead>
            <tbody>
              {rows.length === 0 ? (
                <EmptyRow colSpan={4}>No expenses recorded yet.</EmptyRow>
              ) : (
                rows.map((r) => (
                  <Tr key={r.id}>
                    <Td className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(r.date)}</Td>
                    <Td><span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-bold">{r.category}</span></Td>
                    <Td>{r.description}</Td>
                    <Td className="font-semibold">{formatMoney(r.amount, currency)}</Td>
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
