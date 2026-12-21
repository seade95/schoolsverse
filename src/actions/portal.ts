"use server";

import { redirect } from "next/navigation";
import { getTenantContext } from "@/lib/tenant";
import { canAccessPortal, isRole, resolvePortal, type Portal } from "@/lib/rbac";
import { updateSessionContext } from "@/lib/auth/session";
import { getSession } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { fail, succeed, type ActionState } from "@/lib/form";
import { getDb } from "@/db";
import { notifications } from "@/db/schema";
import { and, eq } from "drizzle-orm";

/** Switch the active role for the current school, then land on that role's portal. */
export async function switchRoleAndRedirect(fd: FormData): Promise<void> {
  const session = await getSession();
  if (!session) redirect("/login");
  const slug = String(fd.get("slug") ?? "");
  const role = String(fd.get("role") ?? "");
  const ctx = await getTenantContext(slug);
  if (!ctx || !isRole(role) || !ctx.roles.includes(role)) redirect(`/s/${slug}/portal`);
  await updateSessionContext(session.id, ctx.school.id, role);
  await audit({ schoolId: ctx.school.id, actorUserId: session.userId, actorRole: role, action: "auth.switch_role", metadata: { role } });
  const p = resolvePortal(ctx.roles, role);
  redirect(`/s/${slug}/${p ?? "portal"}`);
}

/** Navigate to a specific portal if allowed. */
export async function goToPortal(slug: string, portal: Portal): Promise<never> {
  const ctx = await getTenantContext(slug);
  if (!ctx || !canAccessPortal(ctx.roles, portal)) redirect(`/s/${slug}/portal`);
  redirect(`/s/${slug}/${portal}`);
}

export async function markAllNotificationsRead(slug: string, portal: Portal): Promise<void> {
  const ctx = await getTenantContext(slug);
  if (!ctx?.user) redirect(`/s/${slug}/login`);
  if (!canAccessPortal(ctx.roles, portal)) redirect(`/s/${slug}/portal`);
  const db = await getDb();
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.schoolId, ctx.school.id), eq(notifications.userId, ctx.user.id)));
  redirect(`/s/${slug}/${portal}/notifications`);
}

export async function markNotificationReadFormAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return markNotificationReadAction(fd);
}

export async function markNotificationReadAction(fd: FormData): Promise<ActionState> {
  const slug = String(fd.get("slug") ?? "");
  const id = String(fd.get("id") ?? "");
  const ctx = await getTenantContext(slug);
  if (!ctx?.user) return fail("Please sign in again.");
  const db = await getDb();
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.id, id), eq(notifications.schoolId, ctx.school.id), eq(notifications.userId, ctx.user.id)));
  return succeed();
}
