import Link from "next/link";
import { and, desc, eq, isNull, ne, sql } from "drizzle-orm";
import { Building2, CircleDollarSign, Clock, LifeBuoy, School, TrendingUp, Users } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { PageHeader, StatCard } from "@/components/ui/misc";
import { EmptyRow, Panel, Pill, Table, TableWrap, Td, Th, Tr, pretty, statusTone } from "@/components/portal/ui";
import { formatDate, formatDateTime, formatMoney } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function PlatformOverviewPage() {
  const db = await getDb();

  const [schoolStats, studentCount, staffCount, invoiceStats, ticketStats, plans, recentSchools, recentAudit, perPlan] = await Promise.all([
    db
      .select({ status: s.schools.status, n: sql<number>`count(*)` })
      .from(s.schools)
      .where(isNull(s.schools.deletedAt))
      .groupBy(s.schools.status),
    db.select({ n: sql<number>`count(*)` }).from(s.students).where(and(eq(s.students.status, "active"), isNull(s.students.deletedAt))),
    db.select({ n: sql<number>`count(*)` }).from(s.staff).where(and(eq(s.staff.status, "active"), isNull(s.staff.deletedAt))),
    db
      .select({ status: s.platformInvoices.status, n: sql<number>`count(*)`, total: sql<number>`coalesce(sum(${s.platformInvoices.amount}), 0)` })
      .from(s.platformInvoices)
      .groupBy(s.platformInvoices.status),
    db.select({ status: s.supportTickets.status, n: sql<number>`count(*)` }).from(s.supportTickets).groupBy(s.supportTickets.status),
    db.select().from(s.plans).orderBy(s.plans.sortOrder),
    db
      .select({
        school: s.schools,
        planName: s.plans.name,
        students: sql<number>`(select count(*) from students st where st.school_id = ${s.schools.id} and st.status = 'active')`,
      })
      .from(s.schools)
      .leftJoin(s.plans, eq(s.plans.id, s.schools.planId))
      .where(isNull(s.schools.deletedAt))
      .orderBy(desc(s.schools.createdAt))
      .limit(6),
    db
      .select({ log: s.auditLogs, actorName: s.users.name, schoolName: s.schools.name })
      .from(s.auditLogs)
      .leftJoin(s.users, eq(s.users.id, s.auditLogs.actorUserId))
      .leftJoin(s.schools, eq(s.schools.id, s.auditLogs.schoolId))
      .orderBy(desc(s.auditLogs.createdAt))
      .limit(8),
    db
      .select({ planId: s.schools.planId, n: sql<number>`count(*)` })
      .from(s.schools)
      .where(isNull(s.schools.deletedAt))
      .groupBy(s.schools.planId),
  ]);

  const byStatus = Object.fromEntries(schoolStats.map((r) => [r.status, Number(r.n)]));
  const totalSchools = schoolStats.reduce((sum, r) => sum + Number(r.n), 0);
  const activeStudents = Number(studentCount[0]?.n ?? 0);
  const activeStaff = Number(staffCount[0]?.n ?? 0);
  const invByStatus = Object.fromEntries(invoiceStats.map((r) => [r.status, { n: Number(r.n), total: Number(r.total) }]));
  const paidTotal = invByStatus.paid?.total ?? 0;
  const unpaidTotal = (invByStatus.unpaid?.total ?? 0);
  const ticketsByStatus = Object.fromEntries(ticketStats.map((r) => [r.status, Number(r.n)]));
  const openTickets = (ticketsByStatus.open ?? 0) + (ticketsByStatus.in_progress ?? 0);
  const planCount = Object.fromEntries(perPlan.map((r) => [r.planId ?? "", Number(r.n)]));

  // Recurring revenue represented by schools on active paid subscriptions.
  const activePlanIds = new Set(
    (await db.select({ planId: s.schools.planId }).from(s.schools).where(and(eq(s.schools.status, "active"), eq(s.schools.planStatus, "active"), isNull(s.schools.deletedAt)))).map((r) => r.planId),
  );
  const mrr = plans.filter((p) => activePlanIds.has(p.id)).reduce((sum, p) => sum + p.priceMonthly, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform overview"
        description="Health of the Schoolsverse platform across every school, subscription and support request."
        actions={
          <Link href="/platform/schools" className="inline-flex h-10 items-center gap-2 rounded-xl bg-[rgb(var(--brand))] px-4 text-sm font-semibold text-[rgb(var(--brand-foreground))] shadow-soft hover:brightness-110">
            <School className="h-4 w-4" /> Manage schools
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Schools" value={totalSchools} hint={`${byStatus.active ?? 0} active · ${byStatus.pending ?? 0} pending · ${byStatus.suspended ?? 0} suspended`} icon={<Building2 className="h-5 w-5" />} />
        <StatCard label="Active students" value={activeStudents.toLocaleString()} hint={`${activeStaff.toLocaleString()} active staff`} icon={<Users className="h-5 w-5" />} />
        <StatCard label="Collected platform revenue" value={formatMoney(paidTotal, "NGN")} hint={`${formatMoney(unpaidTotal, "NGN")} outstanding across ${invByStatus.unpaid?.n ?? 0} invoice(s)`} icon={<CircleDollarSign className="h-5 w-5" />} />
        <StatCard label="Active MRR" value={formatMoney(mrr, "NGN")} hint="Schools on an active paid subscription" icon={<TrendingUp className="h-5 w-5" />} />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel
          className="xl:col-span-2"
          title="Recent schools"
          description="Newest tenants on the platform"
          actions={<Link href="/platform/schools" className="text-xs font-semibold text-[rgb(var(--brand))] hover:underline">View all schools</Link>}
        >
          <TableWrap>
            <Table>
              <thead>
                <tr><Th>School</Th><Th>Plan</Th><Th>Students</Th><Th>Status</Th><Th>Joined</Th></tr>
              </thead>
              <tbody>
                {recentSchools.length === 0 ? (
                  <EmptyRow colSpan={5}>No schools have signed up yet.</EmptyRow>
                ) : (
                  recentSchools.map(({ school, planName, students }) => (
                    <Tr key={school.id}>
                      <Td>
                        <Link href={`/platform/schools/${school.id}`} className="font-bold hover:text-[rgb(var(--brand))] hover:underline">{school.name}</Link>
                        <p className="font-mono text-[11px] text-muted-foreground">/s/{school.slug}</p>
                      </Td>
                      <Td className="text-xs">
                        <span className="font-semibold">{planName ?? "No plan"}</span>
                        <p className="text-muted-foreground">{pretty(school.planStatus)}</p>
                      </Td>
                      <Td>{Number(students).toLocaleString()}</Td>
                      <Td><Pill tone={statusTone(school.status)}>{school.status}</Pill></Td>
                      <Td className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(school.createdAt)}</Td>
                    </Tr>
                  ))
                )}
              </tbody>
            </Table>
          </TableWrap>
        </Panel>

        <div className="space-y-6">
          <Panel title="Schools by plan" description="Distribution across active and archived plans">
            <ul className="divide-y">
              {plans.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{p.name}</p>
                    <p className="text-[11px] text-muted-foreground">{p.isActive ? formatMoney(p.priceMonthly, "NGN") + " / month" : "Hidden"}</p>
                  </div>
                  <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-bold">{planCount[p.id] ?? 0}</span>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel
            title="Support queue"
            description="Tickets raised from school portals"
            actions={<Link href="/platform/support" className="text-xs font-semibold text-[rgb(var(--brand))] hover:underline">Open queue</Link>}
          >
            <div className="flex items-center gap-4 p-5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[rgb(var(--brand) / 0.12)] text-[rgb(var(--brand))]">
                <LifeBuoy className="h-6 w-6" />
              </span>
              <div>
                <p className="text-2xl font-extrabold">{openTickets}</p>
                <p className="text-xs text-muted-foreground">{ticketsByStatus.open ?? 0} open · {ticketsByStatus.in_progress ?? 0} in progress · {ticketsByStatus.resolved ?? 0} resolved</p>
              </div>
            </div>
          </Panel>
        </div>
      </div>

      <Panel
        title="Recent platform activity"
        description="Latest audited events across the platform"
        actions={<Link href="/platform/audit" className="text-xs font-semibold text-[rgb(var(--brand))] hover:underline">Full audit log</Link>}
      >
        {recentAudit.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-muted-foreground">No activity recorded yet.</p>
        ) : (
          <ul className="divide-y">
            {recentAudit.map(({ log, actorName, schoolName }) => (
              <li key={log.id} className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">
                    <span className="font-mono text-xs text-[rgb(var(--brand))]">{log.action}</span>
                    {schoolName ? <span className="text-muted-foreground"> · {schoolName}</span> : null}
                  </p>
                  <p className="text-[11px] text-muted-foreground">{actorName ?? "System"} · {log.actorRole || "system"}{log.ip ? ` · ${log.ip}` : ""}</p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground"><Clock className="h-3 w-3" /> {formatDateTime(log.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
