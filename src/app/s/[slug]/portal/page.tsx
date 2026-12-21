import { redirect } from "next/navigation";
import { requireTenantUser } from "@/lib/tenant";
import { resolvePortal } from "@/lib/rbac";

export const dynamic = "force-dynamic";

/** Sends a signed-in member to the portal that matches their role. */
export default async function PortalRedirectPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requireTenantUser(slug);
  const portal = resolvePortal(ctx.roles, ctx.activeRole);
  if (!portal) redirect(`/s/${slug}/login?error=no-access`);
  redirect(`/s/${slug}/${portal}`);
}
