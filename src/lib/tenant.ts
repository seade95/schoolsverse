import { cache } from "react";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { getDb, type AppDb } from "@/db";
import { memberships, schoolLevels, schools, slugHistory, type Membership, type School } from "@/db/schema";
import { getSession, type AuthUser, type SessionInfo } from "@/lib/auth/session";
import { canAccessPortal, hasPermission, permissionsForRoles, resolvePortal, sanitizeRoles, type Permission, type Portal, type Role } from "@/lib/rbac";
import { isLevelKey, type LevelKey } from "@/lib/levels";
import { slugFromHost } from "@/lib/slug";

export interface TenantContext {
  school: School;
  levels: LevelKey[];
  user: AuthUser | null;
  session: SessionInfo | null;
  membership: Membership | null;
  roles: Role[];
  activeRole: Role | null;
  permissions: Permission[];
  db: AppDb;
  can: (permission: Permission) => boolean;
  isMember: boolean;
}

async function loadTenant(slug: string): Promise<TenantContext | null> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(schools)
    .where(and(eq(schools.slug, slug), isNull(schools.deletedAt)))
    .limit(1);
  let school = rows[0];

  if (!school) {
    // Slug rename history → permanent redirect (301)
    const hist = await db.select().from(slugHistory).where(eq(slugHistory.oldSlug, slug)).limit(1);
    if (hist[0]) {
      const target = await db.select().from(schools).where(and(eq(schools.id, hist[0].schoolId), isNull(schools.deletedAt))).limit(1);
      if (target[0]) permanentRedirect(`/s/${target[0].slug}`);
    }
    return null;
  }

  const levelRows = await db.select().from(schoolLevels).where(eq(schoolLevels.schoolId, school.id));
  const levels = levelRows.map((r) => r.level).filter(isLevelKey);

  const session = await getSession();
  const user = session?.user ?? null;
  let membership: Membership | null = null;
  if (user) {
    const m = await db
      .select()
      .from(memberships)
      .where(and(eq(memberships.schoolId, school.id), eq(memberships.userId, user.id), eq(memberships.isActive, true)))
      .limit(1);
    membership = m[0] ?? null;
  }

  const roles = sanitizeRoles(membership?.rolesJson ?? []);
  if (user?.isSuperAdmin && !roles.includes("super_admin")) roles.unshift("super_admin");

  let activeRole: Role | null = null;
  if (roles.length) {
    if (session && session.schoolId === school.id && roles.includes(session.activeRole as Role)) activeRole = session.activeRole as Role;
    else if (membership) activeRole = sanitizeRoles(membership.rolesJson)[0] ?? roles[0];
    else activeRole = roles[0];
  }

  const permissions = permissionsForRoles(roles);

  return {
    school,
    levels,
    user,
    session,
    membership,
    roles,
    activeRole,
    permissions,
    db,
    can: (p: Permission) => permissions.includes(p),
    isMember: Boolean(membership) || Boolean(user?.isSuperAdmin),
  };
}

/** Request-cached tenant resolution. Returns null for unknown slugs. */
export const getTenantContext = cache(async (slug: string): Promise<TenantContext | null> => loadTenant(slug));

/** Tenant context or the branded 404 page. */
export async function requireTenant(slug: string): Promise<TenantContext> {
  const ctx = await getTenantContext(slug);
  if (!ctx) notFound();
  return ctx;
}

/** Tenant context for a signed-in member with at least one role. */
export async function requireTenantUser(slug: string, nextPath?: string): Promise<TenantContext> {
  const ctx = await requireTenant(slug);
  if (!ctx.user) redirect(`/s/${slug}/login${nextPath ? `?next=${encodeURIComponent(nextPath)}` : ""}`);
  if (!ctx.roles.length) redirect(`/s/${slug}/login?error=no-access`);
  return ctx;
}

/** Tenant context restricted to a portal (admin / teacher / student / parent). */
export async function requirePortal(slug: string, portal: Portal, nextPath?: string): Promise<TenantContext> {
  const ctx = await requireTenant(slug);
  if (!ctx.user) redirect(`/s/${slug}/login?next=${encodeURIComponent(nextPath ?? `/s/${slug}/${portal}`)}`);
  if (!ctx.roles.length) redirect(`/s/${slug}/login?error=no-access`);
  if (!canAccessPortal(ctx.roles, portal)) {
    const home = resolvePortal(ctx.roles, ctx.activeRole);
    if (home) redirect(`/s/${slug}/${home}`);
    redirect(`/s/${slug}/login?error=no-access`);
  }
  return ctx;
}

export function assertPermission(ctx: TenantContext, permission: Permission): void {
  if (!hasPermission(ctx.roles, permission)) {
    throw new PermissionError(permission);
  }
}

export class PermissionError extends Error {
  permission: Permission;
  constructor(permission: Permission) {
    super(`You do not have permission to perform this action (${permission}).`);
    this.name = "PermissionError";
    this.permission = permission;
  }
}

/** Resolve a tenant slug from a request hostname (subdomain or custom domain). */
export async function resolveTenantSlugFromHost(host: string): Promise<string | null> {
  const hostname = host.split(":")[0].toLowerCase();
  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "schoolsverse.app";
  const sub = slugFromHost(host, rootDomain);
  if (sub) return sub;
  if (hostname === rootDomain || hostname === `www.${rootDomain}` || hostname === "localhost" || hostname === "127.0.0.1") return null;
  const db = await getDb();
  const rows = await db.select({ slug: schools.slug }).from(schools).where(and(eq(schools.customDomain, hostname), isNull(schools.deletedAt))).limit(1);
  return rows[0]?.slug ?? null;
}

/** Live slug availability check used by the onboarding wizard. */
export async function checkSlugAvailability(slug: string, exceptSchoolId?: string): Promise<{ available: boolean; reason?: string }> {
  const db = await getDb();
  const existing = await db.select({ id: schools.id }).from(schools).where(eq(schools.slug, slug)).limit(1);
  if (existing[0] && existing[0].id !== exceptSchoolId) return { available: false, reason: "This address is already taken." };
  const hist = await db.select({ schoolId: slugHistory.schoolId }).from(slugHistory).where(eq(slugHistory.oldSlug, slug)).limit(1);
  if (hist[0] && hist[0].schoolId !== exceptSchoolId) return { available: false, reason: "This address was recently used by another school." };
  return { available: true };
}
