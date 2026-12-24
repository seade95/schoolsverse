import { requirePortal } from "@/lib/tenant";
import { NotificationsView } from "@/components/portal/notifications-view";

export const dynamic = "force-dynamic";

export default async function BursarNotificationsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, "bursar");
  return <NotificationsView ctx={ctx} portal="bursar" />;
}
