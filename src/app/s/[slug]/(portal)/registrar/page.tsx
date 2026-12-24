import { and, desc, eq, notInArray, sql } from "drizzle-orm";
import { BarChart3, Clock, ClipboardList, GraduationCap } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { activeTerm } from "@/lib/school-queries";
import { decideApplicationAction } from "@/actions/admin";
import { PageHeader, StatCard } from "@/components/ui/misc";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Panel, Pill, Table, TableWrap, Td, Th, Tr, statusTone, pretty } from "@/components/portal/ui";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function RegistrarDashboard({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, "registrar");
  const db = await getDb();
  const schoolId = ctx.school.id;
  const term = await activeTerm(db, schoolId);

  // === Admissions Statistics ===
  const [applications, pendingDecisions, enrolledStudents, admissionTrend] = await Promise.all([
    db
      .select()
      .from(s.applications)
      .where(eq(s.applications.schoolId, schoolId))
      .orderBy(desc(s.applications.createdAt))
      .limit(200),

    db
      .select()
      .from(s.applications)
      .where(and(eq(s.applications.schoolId, schoolId), notInArray(s.applications.status, ["enrolled", "rejected"])))
      .orderBy(desc(s.applications.createdAt))
      .limit(50),

    db
      .select({ n: sql<number>`count(*)` })
      .from(s.students)
      .where(and(eq(s.students.schoolId, schoolId), eq(s.students.status, "active"))),

    db
      .select({
        month: sql<string>`strftime('%Y-%m', ${s.applications.createdAt} / 1000, 'unixepoch')`,
        count: sql<number>`count(*)`,
      })
      .from(s.applications)
      .where(eq(s.applications.schoolId, schoolId))
      .groupBy(sql`strftime('%Y-%m', ${s.applications.createdAt} / 1000, 'unixepoch')`)
      .orderBy(sql`min(${s.applications.createdAt})`),
  ]);

  const pendingCount = pendingDecisions.length;
  const enrolledCount = Number(enrolledStudents[0]?.n ?? 0);

  const statusCounts: Record<string, number> = {};
  for (const a of applications) {
    statusCounts[a.status] = (statusCounts[a.status] ?? 0) + 1;
  }
  const statusLabels = Object.keys(statusCounts);
  const recentApps = applications.slice(0, 10);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Registrar Dashboard"
        description={`${ctx.school.name} · Admissions • ${term ? term.label : "No active term"} • ${enrolledCount} enrolled`}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Pending decisions" value={pendingCount} icon={<Clock className="h-4 w-4" />} hint="Applications awaiting decision" />
        <StatCard label="Enrolled students" value={enrolledCount.toLocaleString()} icon={<GraduationCap className="h-4 w-4" />} />
        <StatCard label="Total applications" value={applications.length} icon={<ClipboardList className="h-4 w-4" />} />
        <StatCard label="Intake months" value={admissionTrend.length} icon={<BarChart3 className="h-4 w-4" />} hint="Active admission periods" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Panel title="Application status distribution" description="Distribution of application statuses">
          {applications.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">No applications yet. Share your admissions page to start receiving applications.</p>
          ) : (
            <ul className="divide-y">
              {statusLabels.map((status) => (
                <li key={status} className="flex items-center justify-between gap-3 px-5 py-3">
                  <span>{pretty(status)}</span>
                  <span>
                    {statusCounts[status]} application{statusCounts[status] === 1 ? "" : "s"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Recent applications" description="Latest admission enquiries">
          {recentApps.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">No applications yet.</p>
          ) : (
            <TableWrap>
              <Table>
                <thead>
                  <tr>
                    <th>Applicant</th>
                    <th>Level</th>
                    <th>Reference</th>
                    <th>Status</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {recentApps.map((app) => (
                    <Tr key={app.id}>
                      <Td>
                        <p className="font-semibold">{app.firstName} {app.lastName}</p>
                        <p className="text-xs text-muted-foreground">{app.parentName} · {app.parentEmail}</p>
                      </Td>
                      <Td className="text-center">{app.level ? app.level.toUpperCase() : "—"}</Td>
                      <Td className="font-mono text-xs">{app.reference}</Td>
                      <Td>
                        <Pill tone={statusTone(app.status)}>{pretty(app.status)}</Pill>
                      </Td>
                      <Td className="text-xs text-muted-foreground">{formatDate(app.createdAt)}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </TableWrap>
          )}
        </Panel>
      </div>

      <div className="grid gap-6">
        <Panel title="Application decisions" description="Manage pending admission decisions">
          {pendingDecisions.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">No pending decisions. All applications have been processed.</p>
          ) : (
            <TableWrap>
              <Table>
                <thead>
                  <tr>
                    <th>Applicant</th>
                    <th>Level</th>
                    <th>Reference</th>
                    <th>Current Status</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingDecisions.map((app) => (
                    <Tr key={app.id}>
                      <Td>
                        <p className="font-semibold">{app.firstName} {app.lastName}</p>
                        <p className="text-xs text-muted-foreground">{app.parentEmail}</p>
                      </Td>
                      <Td className="text-center">{app.level ? app.level.toUpperCase() : "—"}</Td>
                      <Td className="font-mono text-xs">{app.reference}</Td>
                      <Td>
                        <Pill tone={statusTone(app.status)}>{pretty(app.status)}</Pill>
                      </Td>
                      <Td>
                        <div className="flex flex-wrap justify-end gap-2">
                          {(["accepted", "waitlisted", "rejected"] as const).map((status) => (
                            <ActionForm key={status} action={decideApplicationAction} className="inline-block space-y-0">
                              <input type="hidden" name="slug" value={slug} />
                              <input type="hidden" name="applicationId" value={app.id} />
                              <input type="hidden" name="status" value={status} />
                              <SubmitButton size="sm" variant={status === "accepted" ? "success" : "outline"}>
                                {status === "accepted" ? "Accept" : status === "waitlisted" ? "Waitlist" : "Reject"}
                              </SubmitButton>
                            </ActionForm>
                          ))}
                        </div>
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </TableWrap>
          )}
        </Panel>

        <Panel title="Admission trend" description="Applications by intake period">
          {admissionTrend.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">No admission trend data available.</p>
          ) : (
            <ul className="divide-y">
              {admissionTrend.map((item) => (
                <li key={item.month} className="flex items-center justify-between gap-3 px-5 py-3">
                  <span>{item.month}</span>
                  <span>
                    {item.count} application{Number(item.count) === 1 ? "" : "s"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
