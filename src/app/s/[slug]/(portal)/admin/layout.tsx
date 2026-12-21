import { requirePortal } from "@/lib/tenant";
import { PortalChrome } from "@/components/portal/portal-chrome";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, "admin");
  return (
    <PortalChrome ctx={ctx} portal="admin">
      {children}
    </PortalChrome>
  );
}
