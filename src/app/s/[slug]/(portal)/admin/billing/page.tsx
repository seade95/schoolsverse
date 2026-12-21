import { and, desc, eq, sql } from "drizzle-orm";
import { CheckCircle2, CreditCard, LifeBuoy, Send, Sparkles } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { createSupportTicketAction } from "@/actions/settings";
import { PageHeader } from "@/components/ui/misc";
import { Field, Input, Textarea } from "@/components/ui/fields";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { EmptyRow, Panel, Pill, Table, TableWrap, Td, Th, Tr, statusTone, pretty } from "@/components/portal/ui";
import { formatDate, formatDateTime, formatMoney } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminBillingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, "admin");
  const db = await getDb();
  const school = ctx.school;
  const canManage = ctx.can("billing:manage");
  const currency = school.currency || "NGN";

  const [plans, invoices, tickets, studentCount, staffCount] = await Promise.all([
    db.select().from(s.plans).where(eq(s.plans.isActive, true)).orderBy(s.plans.sortOrder),
    db.select().from(s.platformInvoices).where(eq(s.platformInvoices.schoolId, school.id)).orderBy(desc(s.platformInvoices.createdAt)).limit(50),
    db.select({ t: s.supportTickets, userName: s.users.name }).from(s.supportTickets).leftJoin(s.users, eq(s.users.id, s.supportTickets.userId)).where(eq(s.supportTickets.schoolId, school.id)).orderBy(desc(s.supportTickets.createdAt)).limit(30),
    db.select({ n: sql<number>`count(*)` }).from(s.students).where(and(eq(s.students.schoolId, school.id), eq(s.students.status, "active"))),
    db.select({ n: sql<number>`count(*)` }).from(s.staff).where(and(eq(s.staff.schoolId, school.id), eq(s.staff.status, "active"))),
  ]);

  const activePlan = plans.find((p) => p.id === school.planId);
  const maxStudents = activePlan?.maxStudents ?? 0;
  const activeStudents = Number(studentCount[0]?.n ?? 0);
  const activeStaff = Number(staffCount[0]?.n ?? 0);
  const usagePct = maxStudents ? Math.min(100, Math.round((activeStudents / maxStudents) * 100)) : 0;
  const trialDaysLeft = school.trialEndsAt ? Math.max(0, Math.ceil((new Date(school.trialEndsAt).getTime() - Date.now()) / 86400000)) : 0;

  return (
    <div className="space-y-6">
      <PageHeader title="Subscription & billing" description="Your Schoolsverse plan, usage, invoices and support requests." />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="sv-card p-5 lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Current plan</p>
              <h2 className="mt-1 text-2xl font-extrabold">{activePlan?.name ?? "Free trial"}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{activePlan?.description || "Full access to core school management features during your trial."}</p>
            </div>
            <Pill tone={statusTone(school.planStatus)}>{pretty(school.planStatus)}</Pill>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Status</p>
              <p className="mt-1 text-sm font-bold capitalize">{pretty(school.planStatus)}</p>
              {school.planStatus === "trialing" && school.trialEndsAt ? (
                <p className="text-[11px] text-muted-foreground">{trialDaysLeft > 0 ? `${trialDaysLeft} day${trialDaysLeft === 1 ? "" : "s"} left · ends ${formatDate(school.trialEndsAt)}` : "Trial ended"}</p>
              ) : null}
            </div>
            <div className="rounded-xl border p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Monthly price</p>
              <p className="mt-1 text-sm font-bold">{activePlan ? formatMoney(activePlan.priceMonthly, currency) : "—"}</p>
              <p className="text-[11px] text-muted-foreground">{activePlan ? `${formatMoney(activePlan.priceAnnual, currency)} / year` : "Contact us for pricing"}</p>
            </div>
            <div className="rounded-xl border p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">School web address</p>
              <p className="mt-1 font-mono text-sm font-bold">/s/{school.slug}</p>
              <p className="text-[11px] text-muted-foreground">Custom domain: {school.customDomain || "not set"}</p>
            </div>
          </div>
          {activePlan?.featuresJson?.length ? (
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {activePlan.featuresJson.map((f) => (
                <li key={f} className="flex items-start gap-2 text-sm">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /> {f}
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div className="sv-card p-5">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground"><Sparkles className="h-3.5 w-3.5" /> Plan usage</p>
          <div className="mt-4 space-y-4">
            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="font-semibold">Active students</span>
                <span className="text-muted-foreground">{activeStudents} / {maxStudents || "∞"}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div className={`h-full rounded-full ${usagePct >= 90 ? "bg-rose-500" : "bg-[hsl(var(--brand))]"}`} style={{ width: `${usagePct}%` }} />
              </div>
              {maxStudents && activeStudents >= maxStudents ? <p className="mt-1 text-[11px] font-medium text-rose-600">Plan limit reached — upgrade to enroll more students.</p> : null}
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Active staff</span>
              <span className="font-semibold">{activeStaff}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Levels offered</span>
              <span className="font-semibold">{ctx.levels.length}</span>
            </div>
          </div>
          <p className="mt-4 rounded-xl bg-muted/40 p-3 text-[11px] text-muted-foreground">
            To upgrade, downgrade or pay by bank transfer, send a support request below and our team will send a payment link or invoice.
          </p>
        </div>
      </div>

      <Panel title="Available plans" description="Compare plans. Contact support to switch plans.">
        <div className="grid gap-4 p-5 md:grid-cols-3">
          {plans.map((p) => {
            const isCurrent = p.id === school.planId;
            return (
              <div key={p.id} className={`rounded-2xl border p-4 ${isCurrent ? "border-[hsl(var(--brand))] bg-[hsl(var(--brand)/0.05)]" : ""}`}>
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold">{p.name}</h3>
                  {isCurrent ? <Pill tone="brand">Current</Pill> : null}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{p.description}</p>
                <p className="mt-3 text-2xl font-extrabold">{formatMoney(p.priceMonthly, currency)}<span className="text-xs font-medium text-muted-foreground"> / month</span></p>
                <p className="text-[11px] text-muted-foreground">Up to {p.maxStudents.toLocaleString()} students · {p.code}</p>
                <ul className="mt-3 space-y-1.5">
                  {(p.featuresJson ?? []).slice(0, 5).map((f) => (
                    <li key={f} className="flex items-start gap-1.5 text-xs"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" /> {f}</li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </Panel>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Platform invoices" description="Invoices from Schoolsverse for your subscription">
          <TableWrap>
            <Table>
              <thead><tr><Th>Invoice</Th><Th>Plan</Th><Th>Period</Th><Th>Amount</Th><Th>Status</Th><Th>Paid</Th></tr></thead>
              <tbody>
                {invoices.length === 0 ? (
                  <EmptyRow colSpan={6}>No platform invoices yet. During your trial there is nothing to pay.</EmptyRow>
                ) : (
                  invoices.map((inv) => (
                    <Tr key={inv.id}>
                      <Td className="font-mono text-xs">{inv.id.slice(0, 8).toUpperCase()}</Td>
                      <Td className="uppercase">{inv.planCode}</Td>
                      <Td className="text-xs">{inv.periodStart} → {inv.periodEnd}</Td>
                      <Td className="font-semibold">{formatMoney(inv.amount, inv.currency)}</Td>
                      <Td><Pill tone={statusTone(inv.status)}>{inv.status}</Pill></Td>
                      <Td className="text-xs text-muted-foreground">{inv.paidAt ? formatDate(inv.paidAt) : "—"}</Td>
                    </Tr>
                  ))
                )}
              </tbody>
            </Table>
          </TableWrap>
        </Panel>

        <Panel title="Contact support" description="Questions about billing, data migration or training? Send us a message.">
          <div className="p-5">
            <ActionForm action={createSupportTicketAction} resetOnSuccess>
              <input type="hidden" name="slug" value={slug} />
              <Field label="Subject" required><Input name="subject" required placeholder="Upgrade to the Growth plan" /></Field>
              <Field label="How can we help?" required><Textarea name="body" rows={5} required placeholder="Tell us what you need, including the plan or invoice concerned." /></Field>
              <SubmitButton variant="brand"><Send /> Send support request</SubmitButton>
            </ActionForm>
          </div>
        </Panel>
      </div>

      <Panel title={`Support history (${tickets.length})`}>
        {tickets.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-muted-foreground">You have not contacted support yet.</p>
        ) : (
          <ul className="divide-y">
            {tickets.map(({ t, userName }) => (
              <li key={t.id} className="flex flex-col gap-1 px-5 py-3.5 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-sm font-bold"><LifeBuoy className="h-4 w-4 text-[hsl(var(--brand))]" /> {t.subject}</p>
                  <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{t.body}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">{userName || "School admin"} · {formatDateTime(t.createdAt)}</p>
                </div>
                <Pill tone={statusTone(t.status)}>{pretty(t.status)}</Pill>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {canManage ? (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <CreditCard className="h-4 w-4" /> Payments are processed securely through our payment partner. Schoolsverse never stores card details.
        </p>
      ) : null}
    </div>
  );
}
