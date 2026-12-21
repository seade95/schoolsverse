import { and, asc, eq, sql } from "drizzle-orm";
import { CalendarCheck, UserPlus } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { ROLE_LABELS, type Role } from "@/lib/rbac";
import { createStaffAction, recordStaffAttendanceAction, setStaffStatusAction } from "@/actions/admin";
import { PageHeader } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/fields";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Collapsible, EmptyRow, Panel, Pill, Table, TableWrap, Td, Th, Tr, statusTone, pretty } from "@/components/portal/ui";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

const STAFF_ROLES: Role[] = ["teacher", "principal", "vice_principal", "bursar", "registrar", "librarian", "school_admin"];
const STAFF_STATUSES = ["active", "on_leave", "suspended", "exited"] as const;

export default async function AdminStaffPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, "admin");
  const db = await getDb();
  const schoolId = ctx.school.id;
  const today = new Date().toISOString().slice(0, 10);

  const rows = await db
    .select({ staff: s.staff, userEmail: s.users.email, rolesJson: s.memberships.rolesJson })
    .from(s.staff)
    .leftJoin(s.users, eq(s.users.id, s.staff.userId))
    .leftJoin(s.memberships, and(eq(s.memberships.schoolId, schoolId), eq(s.memberships.userId, s.staff.userId)))
    .where(eq(s.staff.schoolId, schoolId))
    .orderBy(asc(s.staff.lastName), asc(s.staff.firstName));

  const todayAtt = await db
    .select({ staffId: s.staffAttendance.staffId, status: s.staffAttendance.status })
    .from(s.staffAttendance)
    .where(and(eq(s.staffAttendance.schoolId, schoolId), eq(s.staffAttendance.date, today)));
  const attMap = new Map(todayAtt.map((a) => [a.staffId, a.status]));

  const [totalRow] = await db.select({ n: sql<number>`count(*)` }).from(s.staff).where(and(eq(s.staff.schoolId, schoolId), eq(s.staff.status, "active")));
  const activeCount = Number(totalRow?.n ?? 0);
  const canManage = ctx.can("staff:manage");

  return (
    <div className="space-y-6">
      <PageHeader title="Staff" description={`${rows.length} staff record${rows.length === 1 ? "" : "s"} · ${activeCount} active · ${todayAtt.length} attendance marked today`} />

      {canManage ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Collapsible summary={<span className="inline-flex items-center gap-2"><UserPlus className="h-4 w-4" /> Add a staff member</span>}>
            <ActionForm action={createStaffAction} resetOnSuccess>
              <input type="hidden" name="slug" value={slug} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="First name" required><Input name="firstName" required /></Field>
                <Field label="Last name" required><Input name="lastName" required /></Field>
                <Field label="Job title" required><Input name="jobTitle" required placeholder="Mathematics Teacher" /></Field>
                <Field label="Department"><Input name="department" placeholder="Sciences" /></Field>
                <Field label="Phone"><Input name="phone" placeholder="0803…" /></Field>
                <Field label="Email" hint="Creates a portal login and emails a temporary password."><Input type="email" name="email" /></Field>
                <Field label="Portal role">
                  <Select name="role" defaultValue="teacher">
                    {STAFF_ROLES.map((r) => (
                      <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Highest qualification"><Input name="qualification" placeholder="B.Ed, M.Sc" /></Field>
                <Field label="Hire date"><Input type="date" name="hireDate" /></Field>
              </div>
              <SubmitButton variant="brand">Add staff member</SubmitButton>
            </ActionForm>
          </Collapsible>

          <Collapsible summary={<span className="inline-flex items-center gap-2"><CalendarCheck className="h-4 w-4" /> Record staff attendance</span>}>
            <ActionForm action={recordStaffAttendanceAction} resetOnSuccess>
              <input type="hidden" name="slug" value={slug} />
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Staff member" required>
                  <Select name="staffId" required defaultValue="">
                    <option value="" disabled>Select…</option>
                    {rows.map(({ staff }) => (
                      <option key={staff.id} value={staff.id}>{staff.lastName} {staff.firstName} — {staff.jobTitle}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Date" required><Input type="date" name="date" defaultValue={today} required /></Field>
                <Field label="Status" required>
                  <Select name="status" defaultValue="present">
                    <option value="present">Present</option>
                    <option value="late">Late</option>
                    <option value="absent">Absent</option>
                    <option value="on_leave">On leave</option>
                  </Select>
                </Field>
              </div>
              <SubmitButton>Save attendance</SubmitButton>
            </ActionForm>
          </Collapsible>
        </div>
      ) : null}

      <Panel title="Staff directory">
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th>Staff no.</Th>
                <Th>Name</Th>
                <Th>Job title</Th>
                <Th>Contact</Th>
                <Th>Role</Th>
                <Th>Status</Th>
                <Th>Today</Th>
                {canManage ? <Th>Change status</Th> : null}
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <EmptyRow colSpan={canManage ? 8 : 7}>No staff members yet. Add your first staff member above.</EmptyRow>
              ) : (
                rows.map(({ staff, userEmail, rolesJson }) => (
                  <Tr key={staff.id}>
                    <Td className="font-mono text-xs">{staff.staffNumber}</Td>
                    <Td>
                      <p className="font-semibold">{staff.lastName} {staff.firstName}</p>
                      <p className="text-xs text-muted-foreground">Hired {staff.hireDate ? formatDate(staff.hireDate) : "—"}</p>
                    </Td>
                    <Td>
                      <p>{staff.jobTitle}</p>
                      <p className="text-xs text-muted-foreground">{[staff.department, staff.qualification].filter(Boolean).join(" · ")}</p>
                    </Td>
                    <Td className="text-xs">
                      <p>{userEmail || staff.email || "—"}</p>
                      <p className="text-muted-foreground">{staff.phone || "No phone"}</p>
                    </Td>
                    <Td>
                      {rolesJson?.length ? (
                        <div className="flex flex-wrap gap-1">
                          {rolesJson.map((r) => (
                            <Pill key={r} tone="brand">{ROLE_LABELS[r as Role] ?? r}</Pill>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">No portal login</span>
                      )}
                    </Td>
                    <Td><Pill tone={statusTone(staff.status)}>{pretty(staff.status)}</Pill></Td>
                    <Td>{attMap.get(staff.id) ? <Pill tone={statusTone(attMap.get(staff.id)!)}>{pretty(attMap.get(staff.id))}</Pill> : <span className="text-xs text-muted-foreground">—</span>}</Td>
                    {canManage ? (
                      <Td>
                        <ActionForm action={setStaffStatusAction} className="flex items-center gap-1.5">
                          <input type="hidden" name="slug" value={slug} />
                          <input type="hidden" name="staffId" value={staff.id} />
                          <Select name="status" defaultValue={staff.status} className="h-9 w-32 py-1 text-xs">
                            {STAFF_STATUSES.map((x) => (
                              <option key={x} value={x}>{pretty(x)}</option>
                            ))}
                          </Select>
                          <SubmitButton size="sm" variant="outline">Set</SubmitButton>
                        </ActionForm>
                      </Td>
                    ) : null}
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
