import Link from "next/link";
import { and, desc, eq, gte, inArray, notInArray, sql } from "drizzle-orm";
import { ArrowRight, Banknote, CalendarDays, ClipboardList, CreditCard, GraduationCap, Receipt, Users } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { canAccessPortal } from "@/lib/rbac";
import { activeTerm } from "@/lib/school-queries";
import { PageHeader, StatCard } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Panel, Pill, Table, TableWrap, Td, Th, Tr, EmptyRow, statusTone, pretty } from "@/components/portal/ui";
import { formatDate, formatDateTime, formatMoney } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminDashboard({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, "admin");
  const db = await getDb();
  const schoolId = ctx.school.id;
  const today = new Date().toISOString().slice(0, 10);

  const [studentRows, staffRows, pendingApps, invoiceAgg, paymentAgg, attRows, recentApps, upcomingEvents, recentPayments, term] = await Promise.all([
    db.select({ n: sql<number>`count(*)` }).from(s.students).where(and(eq(s.students.schoolId, schoolId), eq(s.students.status, "active"))),
    db.select({ n: sql<number>`count(*)` }).from(s.staff).where(and(eq(s.staff.schoolId, schoolId), eq(s.staff.status, "active"))),
    db.select({ n: sql<number>`count(*)` }).from(s.applications).where(and(eq(s.applications.schoolId, schoolId), notInArray(s.applications.status, ["enrolled", "rejected"]))),
    db
      .select({
        outstanding: sql<number>`coalesce(sum(case when ${s.invoices.status} in ('unpaid','partial') then ${s.invoices.total} - ${s.invoices.amountPaid} else 0 end), 0)`,
        collected: sql<number>`coalesce(sum(${s.invoices.amountPaid}), 0)`,
        unpaidCount: sql<number>`sum(case when ${s.invoices.status} in ('unpaid','partial') then 1 else 0 end)`,
      })
      .from(s.invoices)
      .where(eq(s.invoices.schoolId, schoolId)),
    db
      .select({ total: sql<number>`coalesce(sum(${s.payments.amount}), 0)` })
      .from(s.payments)
      .where(and(eq(s.payments.schoolId, schoolId), eq(s.payments.status, "success"))),
    db
      .select({ status: s.attendanceRecords.status, n: sql<number>`count(*)` })
      .from(s.attendanceRecords)
      .where(and(eq(s.attendanceRecords.schoolId, schoolId), eq(s.attendanceRecords.date, today)))
      .groupBy(s.attendanceRecords.status),
    db.select().from(s.applications).where(eq(s.applications.schoolId, schoolId)).orderBy(desc(s.applications.createdAt)).limit(5),
    db.select().from(s.events).where(and(eq(s.events.schoolId, schoolId), gte(s.events.startsAt, new Date()))).orderBy(s.events.startsAt).limit(4),
    db
      .select({ payment: s.payments, firstName: s.students.firstName, lastName: s.students.lastName })
      .from(s.payments)
      .innerJoin(s.students, eq(s.students.id, s.payments.studentId))
      .where(eq(s.payments.schoolId, schoolId))
      .orderBy(desc(s.payments.createdAt))
      .limit(6),
    activeTerm(db, schoolId),
  ]);

  const activeStudents = Number(studentRows[0]?.n ?? 0);
  const activeStaff = Number(staffRows[0]?.n ?? 0);
  const pendingCount = Number(pendingApps[0]?.n ?? 0);
  const outstanding = Number(invoiceAgg[0]?.outstanding ?? 0);
  const collected = Number(invoiceAgg[0]?.collected ?? 0);
  const unpaidCount = Number(invoiceAgg[0]?.unpaidCount ?? 0);
  const totalPayments = Number(paymentAgg[0]?.total ?? 0);
  const presentToday = Number(attRows.find((r) => r.status === "present")?.n ?? 0);
  const markedToday = attRows.reduce((a, r) => a + Number(r.n), 0);
  const currency = ctx.school.currency || "NGN";
  const base = `/s/${slug}/admin`;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${ctx.user?.name?.split(" ")[0] ?? "Admin"}`}
        description={`${ctx.school.name} · ${term ? term.label : "No active term yet"}`}
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href={`${base}/admissions`}>
                <ClipboardList /> Admissions {pendingCount ? `(${pendingCount})` : ""}
              </Link>
            </Button>
            <Button asChild variant="brand" size="sm">
              <Link href={`${base}/students`}>
                <GraduationCap /> Enroll student
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active students" value={activeStudents.toLocaleString()} icon={<GraduationCap className="h-4 w-4" />} hint={`${ctx.levels.map((l) => l.toUpperCase()).join(" · ")}`} />
        <StatCard label="Staff members" value={activeStaff.toLocaleString()} icon={<Users className="h-4 w-4" />} hint="Active teaching & non-teaching" />
        <StatCard label="Fees outstanding" value={formatMoney(outstanding, currency)} icon={<Receipt className="h-4 w-4" />} hint={`${unpaidCount} unpaid/partial invoice${unpaidCount === 1 ? "" : "s"}`} />
        <StatCard label="Collected (all time)" value={formatMoney(collected, currency)} icon={<Banknote className="h-4 w-4" />} hint={`${formatMoney(totalPayments, currency)} in successful payments`} />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel
          title="Recent applications"
          description="Latest admission enquiries"
          className="xl:col-span-2"
          actions={
            <Button asChild variant="ghost" size="sm">
              <Link href={`${base}/admissions`}>
                View all <ArrowRight />
              </Link>
            </Button>
          }
        >
          <TableWrap>
            <Table>
              <thead>
                <tr>
                  <Th>Applicant</Th>
                  <Th>Level</Th>
                  <Th>Reference</Th>
                  <Th>Status</Th>
                  <Th>Received</Th>
                </tr>
              </thead>
              <tbody>
                {recentApps.length === 0 ? (
                  <EmptyRow colSpan={5}>No applications yet. Share your admissions page to start receiving applications.</EmptyRow>
                ) : (
                  recentApps.map((a) => (
                    <Tr key={a.id}>
                      <Td>
                        <p className="font-semibold">
                          {a.firstName} {a.lastName}
                        </p>
                        <p className="text-xs text-muted-foreground">{a.parentName}</p>
                      </Td>
                      <Td>{a.level.toUpperCase()}</Td>
                      <Td className="font-mono text-xs">{a.reference}</Td>
                      <Td>
                        <Pill tone={statusTone(a.status)}>{pretty(a.status)}</Pill>
                      </Td>
                      <Td className="text-xs text-muted-foreground">{formatDate(a.createdAt)}</Td>
                    </Tr>
                  ))
                )}
              </tbody>
            </Table>
          </TableWrap>
        </Panel>

        <div className="space-y-6">
          <Panel title="Today at a glance" description={formatDate(new Date(), { weekday: "long", day: "numeric", month: "long", year: "numeric" })}>
            <div className="space-y-3 p-5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Attendance marked today</span>
                <span className="font-bold">{markedToday}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Present</span>
                <span className="font-bold text-emerald-600">{presentToday}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Absent / late / excused</span>
                <span className="font-bold">{markedToday - presentToday}</span>
              </div>
              <div className="flex items-center justify-between border-t pt-3">
                <span className="text-muted-foreground">Pending applications</span>
                <span className="font-bold">{pendingCount}</span>
              </div>
            </div>
          </Panel>

          <Panel
            title="Upcoming events"
            actions={
              <Button asChild variant="ghost" size="sm">
                <Link href={`${base}/communication`}>
                  Manage <ArrowRight />
                </Link>
              </Button>
            }
          >
            {upcomingEvents.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-muted-foreground">No upcoming events on the calendar.</p>
            ) : (
              <ul className="divide-y">
                {upcomingEvents.map((e) => (
                  <li key={e.id} className="flex items-start gap-3 px-5 py-3">
                    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[hsl(var(--brand)/0.1)] text-[hsl(var(--brand))]">
                      <CalendarDays className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{e.title}</p>
                      <p className="text-xs text-muted-foreground">{formatDateTime(e.startsAt)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>

      <Panel
        title="Latest payments"
        description="Most recent fee transactions"
        actions={
          <Button asChild variant="ghost" size="sm">
            <Link href={`${base}/payments`}>
              All payments <ArrowRight />
            </Link>
          </Button>
        }
      >
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th>Reference</Th>
                <Th>Student</Th>
                <Th>Amount</Th>
                <Th>Method</Th>
                <Th>Status</Th>
                <Th>Date</Th>
              </tr>
            </thead>
            <tbody>
              {recentPayments.length === 0 ? (
                <EmptyRow colSpan={6}>No payments recorded yet. Record cash/bank payments from the Fees page.</EmptyRow>
              ) : (
                recentPayments.map(({ payment: p, firstName, lastName }) => (
                  <Tr key={p.id}>
                    <Td className="font-mono text-xs">{p.reference}</Td>
                    <Td className="font-medium">
                      {firstName} {lastName}
                    </Td>
                    <Td className="font-semibold">{formatMoney(p.amount, currency)}</Td>
                    <Td className="capitalize">{pretty(p.method)}</Td>
                    <Td>
                      <Pill tone={statusTone(p.status)}>{pretty(p.status)}</Pill>
                    </Td>
                    <Td className="text-xs text-muted-foreground">{formatDate(p.paidAt ?? p.createdAt)}</Td>
                  </Tr>
                ))
              )}
            </tbody>
          </Table>
        </TableWrap>
      </Panel>

      {ctx.can("academics:manage") && !term ? (
        <Panel title="Finish setting up your school">
          <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">Create an academic session and term so you can start marking attendance, recording results and billing fees.</p>
            <Button asChild variant="brand" size="sm">
              <Link href={`${base}/settings`}>Open school settings</Link>
            </Button>
          </div>
        </Panel>
      ) : null}

      {canAccessPortal(ctx.roles, "admin") ? (
        <p className="text-center text-xs text-muted-foreground">
          Signed in as {ctx.user?.email}. <Link href={`${base}/notifications`} className="font-semibold text-[hsl(var(--brand))] underline-offset-4 hover:underline">Open notifications</Link>
        </p>
      ) : null}
    </div>
  );
}
