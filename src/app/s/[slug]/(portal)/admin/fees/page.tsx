import { and, desc, eq, sql } from "drizzle-orm";
import { BadgePercent, BellRing, FilePlus2, Plus, Receipt, Wallet } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { LEVELS, LEVEL_KEYS } from "@/lib/levels";
import { listTerms } from "@/lib/school-queries";
import { createFeeStructureAction, deleteFeeStructureAction, generateInvoicesAction, recordManualPaymentAction, saveDiscountAction, sendFeeRemindersAction } from "@/actions/finance";
import { PageHeader } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/fields";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Collapsible, EmptyRow, Panel, Pill, Table, TableWrap, Td, Th, Tr, statusTone, pretty } from "@/components/portal/ui";
import { InlineAction } from "@/components/portal/form-bits";
import { formatDate, formatMoney } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminFeesPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ term?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await requirePortal(slug, "admin");
  const db = await getDb();
  const schoolId = ctx.school.id;
  const currency = ctx.school.currency || "NGN";

  const terms = await listTerms(db, schoolId);
  const term = terms.find((t) => t.id === sp.term) ?? terms.find((t) => t.isCurrent) ?? terms[0] ?? null;

  const [fees, discounts, invoices, paymentsCount] = await Promise.all([
    term ? db.select().from(s.feeStructures).where(and(eq(s.feeStructures.schoolId, schoolId), eq(s.feeStructures.termId, term.id))).orderBy(s.feeStructures.level, s.feeStructures.name) : Promise.resolve([]),
    db.select().from(s.discounts).where(eq(s.discounts.schoolId, schoolId)).orderBy(desc(s.discounts.createdAt)),
    term
      ? db
          .select({ inv: s.invoices, firstName: s.students.firstName, lastName: s.students.lastName, admissionNumber: s.students.admissionNumber })
          .from(s.invoices)
          .innerJoin(s.students, eq(s.students.id, s.invoices.studentId))
          .where(and(eq(s.invoices.schoolId, schoolId), eq(s.invoices.termId, term.id)))
          .orderBy(desc(s.invoices.createdAt))
          .limit(500)
      : Promise.resolve([]),
    db.select({ n: sql<number>`count(*)` }).from(s.payments).where(eq(s.payments.schoolId, schoolId)),
  ]);

  const billed = invoices.reduce((a, i) => a + i.inv.total, 0);
  const paid = invoices.reduce((a, i) => a + i.inv.amountPaid, 0);
  const outstanding = billed - paid;
  const payable = invoices.filter((i) => i.inv.status === "unpaid" || i.inv.status === "partial");
  const canManage = ctx.can("fees:manage");
  const canRecord = ctx.can("payments:record");
  const levelsOffered = LEVEL_KEYS.filter((l) => ctx.levels.includes(l));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fees & invoices"
        description="Set fee items per level, generate term invoices (with automatic sibling discounts) and record payments."
        actions={
          terms.length ? (
            <form method="get">
              <Select name="term" defaultValue={term?.id ?? ""} className="h-9 w-64 text-xs">
                {terms.map((t) => (
                  <option key={t.id} value={t.id}>{t.label}{t.isCurrent ? " (current)" : ""}</option>
                ))}
              </Select>
              <noscript><Button type="submit" size="sm">View</Button></noscript>
            </form>
          ) : null
        }
      />

      {!term ? (
        <Panel><p className="px-5 py-10 text-center text-sm text-muted-foreground">Create an academic session and term in School settings before setting up fees.</p></Panel>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sv-card p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Billed this term</p>
              <p className="mt-2 text-2xl font-extrabold">{formatMoney(billed, currency)}</p>
              <p className="mt-1 text-xs text-muted-foreground">{invoices.length} invoice{invoices.length === 1 ? "" : "s"}</p>
            </div>
            <div className="sv-card p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Collected</p>
              <p className="mt-2 text-2xl font-extrabold text-emerald-600">{formatMoney(paid, currency)}</p>
              <p className="mt-1 text-xs text-muted-foreground">{billed ? Math.round((paid / billed) * 100) : 0}% of billed</p>
            </div>
            <div className="sv-card p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Outstanding</p>
              <p className="mt-2 text-2xl font-extrabold text-rose-600">{formatMoney(outstanding, currency)}</p>
              <p className="mt-1 text-xs text-muted-foreground">{payable.length} unpaid / partial</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <InlineAction action={sendFeeRemindersAction} fields={{ slug }} label={<><BellRing /> Send fee reminders to parents</>} variant="outline" pendingText="Sending…" />
            <Button asChild variant="ghost" size="sm">
              <a href="/api/export/invoices">Export invoices CSV</a>
            </Button>
          </div>

          {canManage ? (
            <div className="grid gap-4 xl:grid-cols-2">
              <Collapsible summary={<span className="inline-flex items-center gap-2"><Plus className="h-4 w-4" /> Add fee item for {term.label}</span>}>
                <ActionForm action={createFeeStructureAction} resetOnSuccess>
                  <input type="hidden" name="slug" value={slug} />
                  <input type="hidden" name="termId" value={term.id} />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Fee item" required><Input name="name" required placeholder="Tuition fee" /></Field>
                    <Field label="Amount (₦)" required><Input type="number" name="amount" min={0} step={1} required placeholder="150000" /></Field>
                    <Field label="Level" required>
                      <Select name="level" required defaultValue="">
                        <option value="" disabled>Select…</option>
                        {levelsOffered.map((l) => (
                          <option key={l} value={l}>{LEVELS[l].label}</option>
                        ))}
                      </Select>
                    </Field>
                    <label className="flex items-end gap-2 pb-3 text-sm"><Checkbox name="isMandatory" defaultChecked /> Mandatory (included in invoices)</label>
                  </div>
                  <SubmitButton variant="brand">Add fee item</SubmitButton>
                </ActionForm>
              </Collapsible>

              <Collapsible summary={<span className="inline-flex items-center gap-2"><FilePlus2 className="h-4 w-4" /> Generate invoices for {term.label}</span>}>
                <ActionForm action={generateInvoicesAction}>
                  <input type="hidden" name="slug" value={slug} />
                  <input type="hidden" name="termId" value={term.id} />
                  <div className="grid gap-4 sm:grid-cols-3">
                    <Field label="Level" hint="Leave blank for all levels">
                      <Select name="level" defaultValue="">
                        <option value="">All levels</option>
                        {levelsOffered.map((l) => (
                          <option key={l} value={l}>{LEVELS[l].label}</option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Due date" required><Input type="date" name="dueDate" required /></Field>
                  </div>
                  <p className="text-xs text-muted-foreground">Creates one invoice per active student using the mandatory fee items for their level. Students who already have an invoice for this term are skipped. Families with 3+ children receive the configured sibling discount automatically.</p>
                  <SubmitButton variant="brand">Generate invoices</SubmitButton>
                </ActionForm>
              </Collapsible>
            </div>
          ) : null}

          <Panel title={`Fee items — ${term.label} (${fees.length})`}>
            <TableWrap>
              <Table>
                <thead><tr><Th>Level</Th><Th>Item</Th><Th>Amount</Th><Th>Mandatory</Th>{canManage ? <Th /> : null}</tr></thead>
                <tbody>
                  {fees.length === 0 ? (
                    <EmptyRow colSpan={canManage ? 5 : 4}>No fee items set for this term yet.</EmptyRow>
                  ) : (
                    fees.map((f) => (
                      <Tr key={f.id}>
                        <Td className="uppercase">{f.level}</Td>
                        <Td className="font-semibold">{f.name}</Td>
                        <Td>{formatMoney(f.amount, currency)}</Td>
                        <Td>{f.isMandatory ? <Pill tone="green">Mandatory</Pill> : <Pill tone="slate">Optional</Pill>}</Td>
                        {canManage ? (
                          <Td className="text-right">
                            <InlineAction action={deleteFeeStructureAction} fields={{ slug, id: f.id }} label="Delete" variant="ghost" />
                          </Td>
                        ) : null}
                      </Tr>
                    ))
                  )}
                </tbody>
              </Table>
            </TableWrap>
          </Panel>

          {canRecord && payable.length ? (
            <Collapsible summary={<span className="inline-flex items-center gap-2"><Wallet className="h-4 w-4" /> Record a manual payment (cash / bank transfer)</span>}>
              <ActionForm action={recordManualPaymentAction} resetOnSuccess>
                <input type="hidden" name="slug" value={slug} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Invoice" required className="sm:col-span-2">
                    <Select name="invoiceId" required defaultValue="">
                      <option value="" disabled>Select an unpaid or partial invoice…</option>
                      {payable.map(({ inv, firstName, lastName, admissionNumber }) => (
                        <option key={inv.id} value={inv.id}>
                          {inv.reference} — {lastName} {firstName} ({admissionNumber}) — balance {formatMoney(inv.total - inv.amountPaid, currency)}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Amount received (₦)" required><Input type="number" name="amount" min={1} required placeholder="e.g. 50000" /></Field>
                  <Field label="Payment method" required>
                    <Select name="method" required defaultValue="bank_transfer">
                      <option value="bank_transfer">Bank transfer</option>
                      <option value="cash">Cash</option>
                    </Select>
                  </Field>
                  <Field label="Bank / teller reference"><Input name="reference" placeholder="Optional" /></Field>
                  <Field label="Notes"><Input name="notes" placeholder="Optional note for the bursary record" /></Field>
                </div>
                <SubmitButton variant="brand">Record payment</SubmitButton>
              </ActionForm>
            </Collapsible>
          ) : null}

          <Panel title={`Invoices — ${term.label} (${invoices.length})`}>
            <TableWrap>
              <Table>
                <thead><tr><Th>Reference</Th><Th>Student</Th><Th>Total</Th><Th>Paid</Th><Th>Balance</Th><Th>Due</Th><Th>Status</Th></tr></thead>
                <tbody>
                  {invoices.length === 0 ? (
                    <EmptyRow colSpan={7}>No invoices generated for this term yet.</EmptyRow>
                  ) : (
                    invoices.map(({ inv, firstName, lastName, admissionNumber }) => (
                      <Tr key={inv.id}>
                        <Td className="font-mono text-xs">{inv.reference}</Td>
                        <Td>
                          <p className="font-semibold">{lastName} {firstName}</p>
                          <p className="font-mono text-[11px] text-muted-foreground">{admissionNumber}</p>
                        </Td>
                        <Td>{formatMoney(inv.total, currency)}</Td>
                        <Td>{formatMoney(inv.amountPaid, currency)}</Td>
                        <Td className="font-semibold">{formatMoney(Math.max(0, inv.total - inv.amountPaid), currency)}</Td>
                        <Td className="text-xs">{formatDate(inv.dueDate)}</Td>
                        <Td><Pill tone={statusTone(inv.status)}>{inv.status}</Pill></Td>
                      </Tr>
                    ))
                  )}
                </tbody>
              </Table>
            </TableWrap>
          </Panel>

          <Panel title={`Discounts (${discounts.length})`} description="Named discount rules. Sibling discount (name containing “sibling”, type percent) is auto-applied when a family has 3+ children.">
            {canManage ? (
              <div className="border-b p-5">
                <Collapsible summary={<span className="inline-flex items-center gap-2"><BadgePercent className="h-4 w-4" /> Add discount rule</span>} tone="plain">
                  <ActionForm action={saveDiscountAction} resetOnSuccess>
                    <input type="hidden" name="slug" value={slug} />
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      <Field label="Name" required><Input name="name" required placeholder="Sibling discount" /></Field>
                      <Field label="Type" required>
                        <Select name="type" defaultValue="percent">
                          <option value="percent">Percent (%)</option>
                          <option value="fixed">Fixed (₦)</option>
                        </Select>
                      </Field>
                      <Field label="Value" required><Input type="number" name="value" min={0} required /></Field>
                      <Field label="Code"><Input name="code" placeholder="SIBLING10" /></Field>
                    </div>
                    <Field label="Description"><Input name="description" placeholder="10% off for families with three or more children" /></Field>
                    <SubmitButton>Add discount</SubmitButton>
                  </ActionForm>
                </Collapsible>
              </div>
            ) : null}
            <TableWrap>
              <Table>
                <thead><tr><Th>Name</Th><Th>Type</Th><Th>Value</Th><Th>Code</Th><Th>Active</Th></tr></thead>
                <tbody>
                  {discounts.length === 0 ? (
                    <EmptyRow colSpan={5}>No discounts configured.</EmptyRow>
                  ) : (
                    discounts.map((d) => (
                      <Tr key={d.id}>
                        <Td className="font-semibold">{d.name}</Td>
                        <Td className="capitalize">{d.type}</Td>
                        <Td>{d.type === "percent" ? `${d.value}%` : formatMoney(d.value, currency)}</Td>
                        <Td className="font-mono text-xs">{d.code || "—"}</Td>
                        <Td>{d.isActive ? <Pill tone="green">Active</Pill> : <Pill tone="slate">Inactive</Pill>}</Td>
                      </Tr>
                    ))
                  )}
                </tbody>
              </Table>
            </TableWrap>
          </Panel>

          <p className="text-xs text-muted-foreground">{Number(paymentsCount[0]?.n ?? 0)} payments recorded across all terms. {!canRecord && !canManage ? "You have read-only access to finance." : ""}</p>
        </>
      )}
    </div>
  );
}
