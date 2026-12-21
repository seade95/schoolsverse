import { requirePortal } from "@/lib/tenant";
import { loadContacts, loadInbox } from "@/lib/messages-server";
import { MessagesView } from "@/components/portal/messages-view";
import { PageHeader } from "@/components/ui/misc";

export const dynamic = "force-dynamic";

export default async function TeacherMessagesPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ thread?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await requirePortal(slug, "teacher");
  const [threads, contacts] = await Promise.all([loadInbox(ctx), loadContacts(ctx, "teacher")]);

  return (
    <div className="space-y-6">
      <PageHeader title="Messages" description="Talk to parents about their children's progress and coordinate with colleagues. Messages appear in each recipient's notifications." />
      <MessagesView slug={slug} portal="teacher" threads={threads} contacts={contacts} selectedId={sp.thread} />
    </div>
  );
}
