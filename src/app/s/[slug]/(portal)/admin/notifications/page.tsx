import { requirePortal } from "@/lib/tenant";
import { NotificationsView } from "@/components/portal/notifications-view";

export const dynamic = "force-dynamic";

export default async function AdminNotificationsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, "admin");
  return <NotificationsView ctx={ctx} portal="admin" />;
}
