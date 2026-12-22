import { requirePortal } from "@/lib/tenant";
import { PortalChrome } from "@/components/portal/portal-chrome";

export const dynamic = "force-dynamic";

export default async function RegistrarLayout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, "registrar");
  return (
    <PortalChrome ctx={ctx} portal="registrar">
      {children}
    </PortalChrome>
  );
}