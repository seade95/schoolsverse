import { and, desc, eq, inArray, ne } from "drizzle-orm";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import type { TenantContext } from "@/lib/tenant";
import { canAccessPortal, ROLE_LABELS, type Role } from "@/lib/rbac";
import { teacherAssignments } from "@/lib/portal-data";

export interface InboxMessage {
  id: string;
  body: string;
  senderUserId: string;
  senderName: string;
  mine: boolean;
  createdAt: Date;
}

export interface InboxThread {
  id: string;
  subject: string;
  lastMessageAt: Date;
  others: string[];
  messages: InboxMessage[];
}

export interface ContactOption {
  id: string;
  name: string;
  roleLabel: string;
}

/** Threads the signed-in user participates in (admins see every thread in the school). */
export async function loadInbox(ctx: TenantContext): Promise<InboxThread[]> {
  if (!ctx.user) return [];
  const db = await getDb();
  const schoolId = ctx.school.id;
  const me = ctx.user.id;
  const isAdmin = canAccessPortal(ctx.roles, "admin");

  const threads = await db
    .select()
    .from(s.messageThreads)
    .where(eq(s.messageThreads.schoolId, schoolId))
    .orderBy(desc(s.messageThreads.lastMessageAt))
    .limit(80);
  const visible = threads.filter((t) => isAdmin || (t.participantIdsJson ?? []).includes(me));
  if (!visible.length) return [];

  const threadIds = visible.map((t) => t.id);
  const [msgs, users] = await Promise.all([
    db.select().from(s.messages).where(and(eq(s.messages.schoolId, schoolId), inArray(s.messages.threadId, threadIds))).orderBy(s.messages.createdAt),
    db.select({ id: s.users.id, name: s.users.name }).from(s.users).where(eq(s.users.id, me)).limit(1),
  ]);
  const participantIds = Array.from(new Set(visible.flatMap((t) => (t.participantIdsJson ?? []) as string[])));
  const people = participantIds.length
    ? await db.select({ id: s.users.id, name: s.users.name }).from(s.users).where(inArray(s.users.id, participantIds))
    : users;
  const nameById = new Map(people.map((p) => [p.id, p.name]));
  const msgsByThread = new Map<string, InboxMessage[]>();
  for (const m of msgs) {
    const list = msgsByThread.get(m.threadId) ?? [];
    list.push({
      id: m.id,
      body: m.body,
      senderUserId: m.senderUserId,
      senderName: m.senderUserId === me ? "You" : nameById.get(m.senderUserId) ?? "Member",
      mine: m.senderUserId === me,
      createdAt: m.createdAt,
    });
    msgsByThread.set(m.threadId, list);
  }

  return visible.map((t) => ({
    id: t.id,
    subject: t.subject,
    lastMessageAt: t.lastMessageAt,
    others: ((t.participantIdsJson ?? []) as string[]).filter((p) => p !== me).map((p) => nameById.get(p) ?? "Member"),
    messages: msgsByThread.get(t.id) ?? [],
  }));
}

/**
 * People the signed-in user can start a new conversation with.
 * - Parents message staff members.
 * - Teachers message staff plus guardians of students in their classes.
 * - Admins message every active member.
 */
export async function loadContacts(ctx: TenantContext, portal: "admin" | "teacher" | "parent"): Promise<ContactOption[]> {
  if (!ctx.user) return [];
  const db = await getDb();
  const schoolId = ctx.school.id;
  const me = ctx.user.id;
  const members = await db
    .select({ mem: s.memberships, name: s.users.name })
    .from(s.memberships)
    .innerJoin(s.users, eq(s.users.id, s.memberships.userId))
    .where(and(eq(s.memberships.schoolId, schoolId), eq(s.memberships.isActive, true), ne(s.memberships.userId, me)))
    .orderBy(s.users.name);

  const isStaff = (roles: string[]) => roles.some((r) => r !== "parent" && r !== "student");
  const roleLabel = (roles: string[]) => {
    const staff = roles.find((r) => r !== "parent" && r !== "student");
    if (staff) return ROLE_LABELS[staff as Role] ?? staff;
    if (roles.includes("parent")) return "Parent";
    if (roles.includes("student")) return "Student";
    return "Member";
  };

  const pick = (list: typeof members): ContactOption[] => list.map((m) => ({ id: m.mem.userId, name: m.name, roleLabel: roleLabel(m.mem.rolesJson) }));

  if (portal === "admin") return pick(members);

  if (portal === "parent") {
    return pick(members.filter((m) => isStaff(m.mem.rolesJson)));
  }

  // Teacher: staff members plus guardians of students in their arms.
  const staffContacts = members.filter((m) => isStaff(m.mem.rolesJson));
  const { classSubjects, formArms } = await teacherAssignments(ctx);
  const armIds = Array.from(new Set([...classSubjects.map((c) => c.armId), ...formArms.map((a) => a.id)]));
  let guardianUserIds = new Set<string>();
  if (armIds.length) {
    const rows = await db
      .select({ userId: s.guardians.userId })
      .from(s.students)
      .innerJoin(s.studentGuardians, eq(s.studentGuardians.studentId, s.students.id))
      .innerJoin(s.guardians, eq(s.guardians.id, s.studentGuardians.guardianId))
      .where(and(eq(s.students.schoolId, schoolId), eq(s.students.status, "active"), inArray(s.students.armId, armIds)));
    guardianUserIds = new Set(rows.map((r) => r.userId).filter(Boolean) as string[]);
  }
  const parentContacts = members.filter((m) => guardianUserIds.has(m.mem.userId));
  const seen = new Set<string>();
  return [...staffContacts, ...parentContacts]
    .filter((m) => (seen.has(m.mem.userId) ? false : (seen.add(m.mem.userId), true)))
    .map((m) => ({ id: m.mem.userId, name: m.name, roleLabel: roleLabel(m.mem.rolesJson) }));
}
