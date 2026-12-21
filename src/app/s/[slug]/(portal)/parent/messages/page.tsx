import { requirePortal } from "@/lib/tenant";
import { loadContacts, loadInbox } from "@/lib/messages-server";
import { MessagesView } from "@/components/portal/messages-view";
import { PageHeader } from "@/components/ui/misc";

export const dynamic = "force-dynamic";

export default async function ParentMessagesPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ thread?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await requirePortal(slug, "parent");
  const [threads, contacts] = await Promise.all([loadInbox(ctx), loadContacts(ctx, "parent")]);

  return (
    <div className="space-y-6">
      <PageHeader title="Messages" description="Message your children's teachers, the bursary and the school office. Replies appear here and in your notifications." />
      <MessagesView slug={slug} portal="parent" threads={threads} contacts={contacts} selectedId={sp.thread} />
    </div>
  );
}
