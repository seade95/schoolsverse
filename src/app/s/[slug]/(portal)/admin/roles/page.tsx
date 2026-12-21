import { asc, eq } from "drizzle-orm";
import { ShieldCheck, UserCheck, UserX } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { ROLES, ROLE_LABELS, type Role } from "@/lib/rbac";
import { updateMemberRolesAction } from "@/actions/settings";
import { PageHeader } from "@/components/ui/misc";
import { Checkbox } from "@/components/ui/fields";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { EmptyRow, Panel, Pill, Table, TableWrap, Td, Th, Tr } from "@/components/portal/ui";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

const ASSIGNABLE_ROLES = ROLES.filter((r) => r !== "super_admin");

export default async function AdminRolesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, "admin");
  const db = await getDb();
  const schoolId = ctx.school.id;

  const members = await db
    .select({ mem: s.memberships, name: s.users.name, email: s.users.email, phone: s.users.phone, lastLogin: s.users.lastLoginAt })
    .from(s.memberships)
    .innerJoin(s.users, eq(s.users.id, s.memberships.userId))
    .where(eq(s.memberships.schoolId, schoolId))
    .orderBy(asc(s.users.name));

  const staffRows = await db.select({ userId: s.staff.userId, jobTitle: s.staff.jobTitle, status: s.staff.status }).from(s.staff).where(eq(s.staff.schoolId, schoolId));
  const staffByUser = new Map(staffRows.filter((r) => r.userId).map((r) => [r.userId!, r]));
  const canManage = ctx.can("staff:manage");

  const active = members.filter((m) => m.mem.isActive).length;
  const byRole = new Map<string, number>();
  for (const m of members) for (const r of m.mem.rolesJson) byRole.set(r, (byRole.get(r) ?? 0) + 1);

  return (
    <div className="space-y-6">
      <PageHeader title="Users & roles" description={`${members.length} portal account${members.length === 1 ? "" : "s"} in this school · ${active} active. Roles control what each person can see and do; changes apply immediately.`} />

      <div className="flex flex-wrap gap-2">
        {ASSIGNABLE_ROLES.map((r) => (
          <span key={r} className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1.5 text-xs">
            <span className="font-semibold">{ROLE_LABELS[r]}</span>
            <span className="rounded-full bg-muted px-1.5 text-[10px] font-bold text-muted-foreground">{byRole.get(r) ?? 0}</span>
          </span>
        ))}
      </div>

      {!canManage ? (
        <div className="flex items-center gap-2 rounded-2xl border bg-muted/30 p-4 text-sm text-muted-foreground">
          <ShieldCheck className="h-4 w-4" /> You can view portal members but only a School Admin can change roles.
        </div>
      ) : null}

      <Panel title="Portal members" description="Tick every portal a staff member needs. The school owner always keeps School Admin.">
        <TableWrap>
          <Table>
            <thead>
              <tr><Th>Member</Th><Th>Contact</Th><Th>Roles</Th><Th>Status</Th><Th>Joined</Th>{canManage ? <Th>Manage</Th> : null}</tr>
            </thead>
            <tbody>
              {members.length === 0 ? (
                <EmptyRow colSpan={canManage ? 6 : 5}>No portal members yet.</EmptyRow>
              ) : (
                members.map(({ mem, name, email, phone, lastLogin }) => {
                  const isOwner = ctx.school.ownerUserId === mem.userId;
                  const st = staffByUser.get(mem.userId);
                  return (
                    <Tr key={mem.id}>
                      <Td>
                        <p className="font-semibold">
                          {name} {isOwner ? <Pill tone="brand" className="ml-1">Owner</Pill> : null}
                        </p>
                        {st?.jobTitle ? <p className="text-xs text-muted-foreground">{st.jobTitle}</p> : null}
                      </Td>
                      <Td className="text-xs">
                        <p>{email}</p>
                        <p className="text-muted-foreground">{phone || "No phone"}</p>
                      </Td>
                      <Td>
                        <div className="flex flex-wrap gap-1">
                          {mem.rolesJson.map((r) => (
                            <Pill key={r} tone="brand">{ROLE_LABELS[r as Role] ?? r}</Pill>
                          ))}
                        </div>
                      </Td>
                      <Td>
                        {mem.isActive ? <Pill tone="green"><UserCheck className="h-3 w-3" /> Active</Pill> : <Pill tone="red"><UserX className="h-3 w-3" /> Disabled</Pill>}
                      </Td>
                      <Td className="text-xs text-muted-foreground">
                        <p>{formatDate(mem.createdAt)}</p>
                        <p>Last login: {lastLogin ? formatDate(lastLogin) : "never"}</p>
                      </Td>
                      {canManage ? (
                        <Td>
                          <details className="group">
                            <summary className="cursor-pointer list-none text-xs font-bold text-[hsl(var(--brand))]">Edit roles</summary>
                            <div className="pt-3">
                              <ActionForm action={updateMemberRolesAction} className="min-w-[220px]">
                                <input type="hidden" name="slug" value={slug} />
                                <input type="hidden" name="userId" value={mem.userId} />
                                <div className="grid grid-cols-2 gap-1.5">
                                  {ASSIGNABLE_ROLES.map((r) => (
                                    <label key={r} className="flex items-center gap-1.5 text-xs">
                                      <Checkbox name="roles" value={r} defaultChecked={mem.rolesJson.includes(r)} disabled={isOwner && r !== "school_admin"} /> {ROLE_LABELS[r]}
                                    </label>
                                  ))}
                                </div>
                                <label className="mt-2 flex items-center gap-1.5 text-xs font-medium">
                                  <Checkbox name="isActive" defaultChecked={mem.isActive} /> Account active
                                </label>
                                <SubmitButton size="sm" variant="brand" className="mt-2">Save roles</SubmitButton>
                              </ActionForm>
                            </div>
                          </details>
                        </Td>
                      ) : null}
                    </Tr>
                  );
                })
              )}
            </tbody>
          </Table>
        </TableWrap>
      </Panel>
    </div>
  );
}
