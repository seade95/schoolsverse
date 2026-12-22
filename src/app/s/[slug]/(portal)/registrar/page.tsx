import Link from "next/link";
import { and, eq, gte, lte, sql } from "drizzle-orm";
import { Building2, Calendar, ClipboardList, FileText, GraduationCap, HeartPulse, LayoutDashboard, Magnet, Shield, Users } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { activeTerm } from "@/lib/school-queries";
import { PageHeader, StatCard } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Panel, Pill, Table, TableWrap, Td, Th, Tr, EmptyRow } from "@/components/portal/ui";
import { formatDate, formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function RegistrarDashboard({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, "registrar");
  const db = await getDb();
  const schoolId = ctx.school.id;
  const term = await activeTerm(db, schoolId);
  const today = new Date().toISOString().slice(0, 10);

  // === Admissions Statistics ===
  const [applications, pendingDecisions, enrolledStudents, admissionTrend] = await Promise.all([
    // All applications
    db.select({ 
      application: s.applications,
      firstName: s.students.firstName,
      lastName: s.students.lastName,
      admissionNumber: s.students.admissionNumber,
      level: s.students.level,
    })
    .from(s.applications)
    .leftJoin(s.students, eq(s.students.id, s.applications.convertedStudentId))
    .where(eq(s.applications.schoolId, schoolId))
    .orderBy(desc(s.applications.createdAt))
    .limit(200),

    // Pending decisions
    db.select({ n: sql`count(*)` }).from(s.applications).where(and(eq(s.applications.schoolId, schoolId), notInArray(s.applications.status, ["enrolled", "rejected"]))),

    // Enrolled students
    db.select({ n: sql`count(*)` }).from(s.students).where(and(eq(s.students.schoolId, schoolId), eq(s.students.status, "active"))),

    // Admission trend (applications by month - simplified)
    db.select({ 
      month: sql`strftime('%Y-%m', ${s.applications.createdAt})`,
      count: sql`count(*)`,
    }).from(s.applications).where(eq(s.applications.schoolId, schoolId)).groupBy(sql`strftime('%Y-%m', ${s.applications.createdAt})`).orderBy(sql`min(${s.applications.createdAt})`),
  ]);

  const pendingCount = Number(pendingDecisions[0]?.n ?? 0);
  const enrolledCount = Number(enrolledStudents[0]?.n ?? 0);

  // Compute application status counts
  const statusCounts: Record<string, number> = {};
  applications.forEach((a) => {
    const status = a.application.status;
    statusCounts[status] = (statusCounts[status] || 0) + 1;
  });

  // Recent admissions
  const recentApps = applications.filter((a, i) => i < 10);

  // Application status distribution
  const statusLabels = Object.keys(statusCounts);
  const statusData = Object.values(statusCounts);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Registrar Dashboard`}
        description={`${ctx.school.name} · Admissions • ${term ? term.label : "No active term"} • ${enrolledCount} enrolled`}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Pending decisions" value={pendingCount} icon={<Clock className="h-4 w-4" />} hint="Applications awaiting decision" tone="amber" />
        <StatCard label="Enrolled students" value={enrolledCount.toLocaleString()} icon={<GraduationCap className="h-4 w-4" />} />
        <StatCard label="Total applications" value={applications.length} icon={<ClipboardList className="h-4 w-4" />} />
        <StatCard label="Admission trend" value={"See chart"} icon={<BarChart3 className="h-4 w-4" />} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Panel title="Application status distribution" description="Distribution of application statuses">
          {applications.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">No applications yet. Share your admissions page to start receiving applications.</p>
          ) : (
            <ul className="divide-y">
              {statusLabels.map((status, i) => (
                <li key={status} className="flex items-center justify-between gap-3 px-5 py-3">
                  <span>{status === "submitted" ? "Submitted" : status === "screening" ? "Screening" : status === "interview_scheduled" ? "Interview Scheduled" : status === "interviewed" ? "Interviewed" : status === "accepted" ? "Accepted" : status === "rejected" ? "Rejected" : "Waitlisted"}</span>
                  <span>{statusCounts[status]} application{s}</span>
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
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {recentApps.map((app) => (
                    <Tr key={app.application.id}>
                      <Td>
                        <p className="font-semibold">{app.firstName} {app.lastName}</p>
                        <p className="text-xs text-muted-foreground">{app.admissionNumber}</p>
                      </Td>
                      <Td className="text-center">{app.level ? app.level.toUpperCase() : "—"}</Td>
                      <Td className="font-mono text-xs">{app.reference}</Td>
                      <Td>
                        <Pill tone={statusTone(app.application.status)}>{pretty(app.application.status)}</Pill>
                      </Td>
                      <Td className="text-xs text-muted-foreground">{formatDate(app.application.createdAt)}</Td>
                      <Td className="text-right">
                        <Button variant="ghost" size="sm"><Link href={`/s/${slug}/registrar/application/${app.application.id}`}>View</Link></Button>
                      </Td>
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
          {pendingCount === 0 ? (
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
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingDecisions.map((app) => (
                    <Tr key={app.id}>
                      <Td>
                        <p className="font-semibold">{app.firstName} {app.lastName}</p>
                        <p className="text-xs text-muted-foreground">{app.admissionNumber}</p>
                      </Td>
                      <Td className="text-center">{app.level ? app.level.toUpperCase() : "—"}</Td>
                      <Td className="font-mono text-xs">{app.reference}</Td>
                      <Td>
                        <Pill tone="amber">{app.status}</Pill>
                      </Td>
                      <Td className="text-right">
                        <Button variant="outline" size="sm">Accept</Button>
                        <Button variant="outline" size="sm" ml-1>Reject</Button>
                        <Button variant="outline" size="sm" ml-1>Waitlist</Button>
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
              {admissionTrend.map((item, i) => (
                <li key={i} className="flex items-center justify-between gap-3 px-5 py-3">
                  <span>{item.month}</span>
                  <span>{item.count} application{s}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="mt-8">
        <Panel title="Documents uploaded" description="Recent document submissions">
          {/* TODO: Implement document tracking */}
          <p className="px-5 py-8 text-center text-sm text-muted-foreground">Document tracking not yet configured.</p>
        </Panel>
      </div>
    </div>
  );
}