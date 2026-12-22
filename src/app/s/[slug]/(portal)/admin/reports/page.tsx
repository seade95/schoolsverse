import { and, asc, eq, gte, sql } from "drizzle-orm";
import { BarChart3, Download, FileSpreadsheet, GraduationCap, TrendingUp, Users } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { LEVELS, LEVEL_LIST } from "@/lib/levels";
import { activeTerm } from "@/lib/school-queries";
import { PageHeader } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { EmptyRow, Panel, Pill, Table, TableWrap, Td, Th, Tr } from "@/components/portal/ui";
import { formatMoney, pct } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminReportsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, "admin");
  const db = await getDb();
  const schoolId = ctx.school.id;
  const currency = ctx.school.currency || "NGN";
  const since = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);

  const term = await activeTerm(db, schoolId);
  const [byLevelGender, byArm, attendance, invoiceAgg, resultStatus, appStats, staffStats, topCollections] = await Promise.all([
    db
      .select({ level: s.students.level, gender: s.students.gender, n: sql<number>`count(*)` })
      .from(s.students)
      .where(and(eq(s.students.schoolId, schoolId), eq(s.students.status, "active")))
      .groupBy(s.students.level, s.students.gender),
    db
      .select({ armId: s.arms.id, className: s.classes.name, armName: s.arms.name, capacity: s.arms.capacity, n: sql<number>`count(${s.students.id})` })
      .from(s.arms)
      .innerJoin(s.classes, eq(s.classes.id, s.arms.classId))
      .leftJoin(s.students, and(eq(s.students.armId, s.arms.id), eq(s.students.status, "active")))
      .where(eq(s.arms.schoolId, schoolId))
      .groupBy(s.arms.id, s.classes.name, s.arms.name, s.arms.capacity, s.classes.sortOrder)
      .orderBy(asc(s.classes.sortOrder), asc(s.classes.name), asc(s.arms.name)),
    db
      .select({ status: s.attendanceRecords.status, n: sql<number>`count(*)` })
      .from(s.attendanceRecords)
      .where(and(eq(s.attendanceRecords.schoolId, schoolId), gte(s.attendanceRecords.date, since)))
      .groupBy(s.attendanceRecords.status),
    db
      .select({
        total: sql<number>`coalesce(sum(${s.invoices.total}), 0)`,
        paid: sql<number>`coalesce(sum(${s.invoices.amountPaid}), 0)`,
        invoices: sql<number>`count(*)`,
        unpaid: sql<number>`sum(case when ${s.invoices.status} in ('unpaid','partial') then 1 else 0 end)`,
      })
      .from(s.invoices)
      .where(eq(s.invoices.schoolId, schoolId)),
    term
      ? db
          .select({ status: s.resultRemarks.status, n: sql<number>`count(*)` })
          .from(s.resultRemarks)
          .where(and(eq(s.resultRemarks.schoolId, schoolId), eq(s.resultRemarks.termId, term.id)))
          .groupBy(s.resultRemarks.status)
      : Promise.resolve([]),
    db
      .select({ status: s.applications.status, n: sql<number>`count(*)` })
      .from(s.applications)
      .where(eq(s.applications.schoolId, schoolId))
      .groupBy(s.applications.status),
    db
      .select({ status: s.staff.status, n: sql<number>`count(*)` })
      .from(s.staff)
      .where(eq(s.staff.schoolId, schoolId))
      .groupBy(s.staff.status),
    db
      .select({ method: s.payments.method, n: sql<number>`count(*)`, total: sql<number>`coalesce(sum(${s.payments.amount}), 0)` })
      .from(s.payments)
      .where(and(eq(s.payments.schoolId, schoolId), eq(s.payments.status, "success")))
      .groupBy(s.payments.method)
      .orderBy(sql`coalesce(sum(${s.payments.amount}), 0) desc`),
  ]);

  const totalStudents = byLevelGender.reduce((a, r) => a + Number(r.n), 0);
  const male = byLevelGender.filter((r) => r.gender === "male").reduce((a, r) => a + Number(r.n), 0);
  const female = byLevelGender.filter((r) => r.gender === "female").reduce((a, r) => a + Number(r.n), 0);
  const levelCounts = new Map<string, number>();
  for (const r of byLevelGender) levelCounts.set(r.level, (levelCounts.get(r.level) ?? 0) + Number(r.n));
  const maxArm = Math.max(1, ...byArm.map((a) => Number(a.n)));

  const attTotal = attendance.reduce((a, r) => a + Number(r.n), 0);
  const attPresent = attendance.find((r) => r.status === "present");
  const attLate = attendance.find((r) => r.status === "late");
  const attAbsent = attendance.find((r) => r.status === "absent");
  const attendanceRate = attTotal ? Math.round(((Number(attPresent?.n ?? 0) + Number(attLate?.n ?? 0)) / attTotal) * 100) : 0;

  const billed = Number(invoiceAgg[0]?.total ?? 0);
  const collected = Number(invoiceAgg[0]?.paid ?? 0);
  const collectionRate = billed ? Math.round((collected / billed) * 100) : 0;
  const staffTotal = staffStats.reduce((a, r) => a + Number(r.n), 0);
  const staffActive = Number(staffStats.find((r) => r.status === "active")?.n ?? 0);
  const appTotal = appStats.reduce((a, r) => a + Number(r.n), 0);
  const enrolledApps = Number(appStats.find((r) => r.status === "enrolled")?.n ?? 0);
  const paymentsTotal = topCollections.reduce((a, r) => a + Number(r.total), 0);

  const exports = [
    { href: "/api/export/students", label: "Students" },
    { href: "/api/export/staff", label: "Staff" },
    { href: "/api/export/invoices", label: "Invoices" },
    { href: "/api/export/payments", label: "Payments" },
    { href: "/api/export/attendance", label: "Attendance" },
    { href: "/api/export/results", label: "Results" },
    { href: "/api/export/applications", label: "Applications" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & analytics"
        description="Live insight into enrolment, attendance, academics and finance. Export any dataset as CSV for offline analysis."
        actions={
          <Button asChild variant="outline" size="sm">
            <a href="/api/export/students"><Download /> Students CSV</a>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="sv-card p-5">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground"><GraduationCap className="h-3.5 w-3.5" /> Enrolment</p>
          <p className="mt-2 text-3xl font-extrabold">{totalStudents.toLocaleString()}</p>
          <p className="mt-1 text-xs text-muted-foreground">{male} boys · {female} girls · {pct(male, Math.max(1, totalStudents))}% / {pct(female, Math.max(1, totalStudents))}%</p>
        </div>
        <div className="sv-card p-5">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground"><TrendingUp className="h-3.5 w-3.5" /> Attendance (30 days)</p>
          <p className="mt-2 text-3xl font-extrabold">{attendanceRate}%</p>
          <p className="mt-1 text-xs text-muted-foreground">{Number(attPresent?.n ?? 0)} present · {Number(attLate?.n ?? 0)} late · {Number(attAbsent?.n ?? 0)} absent</p>
        </div>
        <div className="sv-card p-5">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground"><BarChart3 className="h-3.5 w-3.5" /> Fee collection</p>
          <p className="mt-2 text-3xl font-extrabold">{collectionRate}%</p>
          <p className="mt-1 text-xs text-muted-foreground">{formatMoney(collected, currency)} of {formatMoney(billed, currency)} · {Number(invoiceAgg[0]?.unpaid ?? 0)} open</p>
        </div>
        <div className="sv-card p-5">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground"><Users className="h-3.5 w-3.5" /> Staff</p>
          <p className="mt-2 text-3xl font-extrabold">{staffActive}<span className="text-base font-semibold text-muted-foreground"> / {staffTotal}</span></p>
          <p className="mt-1 text-xs text-muted-foreground">active staff · ratio 1 : {staffActive ? Math.round(totalStudents / staffActive) : "—"} students</p>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Enrolment by level" description="Active students across each school level">
          {totalStudents === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted-foreground">No active students yet.</p>
          ) : (
            <div className="space-y-3 p-5">
              {LEVEL_LIST.filter((l) => ctx.levels.includes(l.key) || (levelCounts.get(l.key) ?? 0) > 0).map((l, i) => {
                const n = levelCounts.get(l.key) ?? 0;
                const ramp = ["bg-green-900", "bg-green-800", "bg-green-700", "bg-green-600", "bg-green-500", "bg-lightgreen-300"];
                return (
                  <div key={l.key}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-semibold">{l.label}</span>
                      <span className="text-muted-foreground">{n} student{n === 1 ? "" : "s"} · {pct(n, Math.max(1, totalStudents))}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-milk-deep">
                      <div className={`h-full rounded-full ${ramp[i % ramp.length]}`} style={{ width: `${totalStudents ? (n / totalStudents) * 100 : 0}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>

        <Panel title="Class arm occupancy" description="Active students per class arm against capacity">
          <TableWrap>
            <Table>
              <thead><tr><Th>Class arm</Th><Th>Students</Th><Th>Capacity</Th><Th>Fill</Th></tr></thead>
              <tbody>
                {byArm.length === 0 ? (
                  <EmptyRow colSpan={4}>No class arms configured yet.</EmptyRow>
                ) : (
                  byArm.map((a) => {
                    const n = Number(a.n);
                    const fill = a.capacity ? Math.round((n / a.capacity) * 100) : 0;
                    return (
                      <Tr key={a.armId}>
                        <Td className="font-semibold">{a.className} {a.armName}</Td>
                        <Td>{n}</Td>
                        <Td>{a.capacity}</Td>
                        <Td>
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
                              <div className={`h-full rounded-full ${fill >= 100 ? "bg-danger" : "bg-[rgb(var(--brand))]"}`} style={{ width: `${Math.min(100, fill)}%` }} />
                            </div>
                            <span className={`text-xs font-semibold ${fill >= 100 ? "text-danger" : ""}`}>{fill}%</span>
                          </div>
                        </Td>
                      </Tr>
                    );
                  })
                )}
              </tbody>
            </Table>
          </TableWrap>
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel title="Attendance mix" description="Last 30 days of marked registers">
          {attTotal === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted-foreground">No attendance recorded in the last 30 days.</p>
          ) : (
            <div className="space-y-4 p-5">
              <div className="flex h-3 overflow-hidden rounded-full">
                {["present", "late", "excused", "absent"].map((st, i) => {
                  const n = Number(attendance.find((r) => r.status === st)?.n ?? 0);
                  const colors = ["bg-green-900", "bg-green-600", "bg-lightgreen-300", "bg-danger"];
                  return n ? <div key={st} className={colors[i]} style={{ width: `${(n / attTotal) * 100}%` }} title={`${st}: ${n}`} /> : null;
                })}
              </div>
              <ul className="grid grid-cols-2 gap-2 text-xs">
                {(["present", "late", "excused", "absent"] as const).map((st) => {
                  const n = Number(attendance.find((r) => r.status === st)?.n ?? 0);
                  return (
                    <li key={st} className="flex items-center justify-between rounded-lg border px-3 py-2">
                      <span className="capitalize text-muted-foreground">{st}</span>
                      <span className="font-bold">{n} · {pct(n, attTotal)}%</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </Panel>

        <Panel title={term ? `Results — ${term.label}` : "Results"} description="Report sheet workflow status this term">
          {!term ? (
            <p className="px-5 py-10 text-center text-sm text-muted-foreground">No current term set.</p>
          ) : resultStatus.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted-foreground">No result sheets created for {term.label} yet.</p>
          ) : (
            <ul className="divide-y">
              {["draft", "submitted", "approved", "published", "withheld"].map((st) => (
                <li key={st} className="flex items-center justify-between px-5 py-2.5 text-sm">
                  <span className="capitalize text-muted-foreground">{st}</span>
                  <span className="font-bold">{Number(resultStatus.find((r) => r.status === st)?.n ?? 0)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Admissions funnel" description={`${appTotal} applications all-time`}>
          {appTotal === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted-foreground">No applications received yet.</p>
          ) : (
            <ul className="divide-y">
              {["submitted", "screening", "interview_scheduled", "accepted", "waitlisted", "rejected", "enrolled"].map((st) => {
                const n = Number(appStats.find((r) => r.status === st)?.n ?? 0);
                return (
                  <li key={st} className="flex items-center justify-between px-5 py-2 text-sm">
                    <span className="capitalize text-muted-foreground">{st.replace(/_/g, " ")}</span>
                    <span className="flex items-center gap-2">
                      <span className="font-bold">{n}</span>
                      {st === "enrolled" ? <Pill tone="green">{pct(enrolledApps, appTotal)}%</Pill> : null}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Payments by channel" description={`${formatMoney(paymentsTotal, currency)} collected via successful payments`}>
          <TableWrap>
            <Table>
              <thead><tr><Th>Channel</Th><Th>Transactions</Th><Th>Amount</Th><Th>Share</Th></tr></thead>
              <tbody>
                {topCollections.length === 0 ? (
                  <EmptyRow colSpan={4}>No successful payments recorded yet.</EmptyRow>
                ) : (
                  topCollections.map((c) => (
                    <Tr key={c.method}>
                      <Td className="font-semibold capitalize">{c.method.replace(/_/g, " ")}</Td>
                      <Td>{Number(c.n)}</Td>
                      <Td className="font-semibold">{formatMoney(Number(c.total), currency)}</Td>
                      <Td>{pct(Number(c.total), Math.max(1, paymentsTotal))}%</Td>
                    </Tr>
                  ))
                )}
              </tbody>
            </Table>
          </TableWrap>
        </Panel>

        <Panel title="Export datasets" description="Download CSV files scoped to this school only">
          <div className="grid gap-2 p-5 sm:grid-cols-2">
            {exports.map((e) => (
              <Button key={e.href} asChild variant="outline" className="justify-start">
                <a href={e.href}><FileSpreadsheet /> {e.label}</a>
              </Button>
            ))}
          </div>
          <p className="border-t px-5 py-3 text-xs text-muted-foreground">Exports respect your role permissions and include every record for {ctx.school.name}.</p>
        </Panel>
      </div>
    </div>
  );
}
