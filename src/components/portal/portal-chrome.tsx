import { and, eq, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { notifications } from "@/db/schema";
import type { TenantContext } from "@/lib/tenant";
import type { Portal } from "@/lib/rbac";
import { navForPortal, type PortalNavGroup } from "@/components/portal/nav";
import { PortalShell } from "@/components/portal/shell";
import { hasPermission, type Permission } from "@/lib/rbac";

/** Shared server wrapper for all four portal shells. */
export async function PortalChrome({ ctx, portal, children }: { ctx: TenantContext; portal: Portal; children: React.ReactNode }) {
  const db = await getDb();
  const unreadRows = ctx.user
    ? await db
        .select({ n: sql<number>`count(*)` })
        .from(notifications)
        .where(and(eq(notifications.schoolId, ctx.school.id), eq(notifications.userId, ctx.user.id), isNull(notifications.readAt)))
    : [];
  const unread = Number(unreadRows[0]?.n ?? 0);
  const allNav = navForPortal(portal, ctx.school.slug);
  const nav: PortalNavGroup[] = allNav
    .map((g) => ({ ...g, items: g.items.filter((i) => !i.permission || canRole(ctx, i.permission)) }))
    .filter((g) => g.items.length > 0);

  return (
    <PortalShell
      school={{ name: ctx.school.name, logoUrl: ctx.school.logoUrl }}
      slug={ctx.school.slug}
      portal={portal}
      user={{ name: ctx.user?.name ?? "User", email: ctx.user?.email ?? "", isSuperAdmin: Boolean(ctx.user?.isSuperAdmin) }}
      roles={ctx.roles}
      activeRole={ctx.activeRole}
      nav={nav}
      unread={unread}
    >
      {children}
    </PortalShell>
  );
}

function canRole(ctx: TenantContext, p: Permission): boolean {
  if (p === "staff:manage") return hasPermission(ctx.roles, "staff:manage") || hasPermission(ctx.roles, "school:update");
  return hasPermission(ctx.roles, p);
}
