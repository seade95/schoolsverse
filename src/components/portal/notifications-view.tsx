import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { Bell, CheckCheck } from "lucide-react";
import { getDb } from "@/db";
import { notifications } from "@/db/schema";
import type { TenantContext } from "@/lib/tenant";
import type { Portal } from "@/lib/rbac";
import { PageHeader } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Panel, Pill, pretty } from "@/components/portal/ui";
import { InlineAction } from "@/components/portal/form-bits";
import { markAllNotificationsRead, markNotificationReadFormAction } from "@/actions/portal";
import { formatDateTime } from "@/lib/utils";
import { cn } from "@/lib/utils";

export async function NotificationsView({ ctx, portal }: { ctx: TenantContext; portal: Portal }) {
  const db = await getDb();
  const rows = ctx.user
    ? await db
        .select()
        .from(notifications)
        .where(and(eq(notifications.schoolId, ctx.school.id), eq(notifications.userId, ctx.user.id)))
        .orderBy(desc(notifications.createdAt))
        .limit(100)
    : [];
  const unread = rows.filter((r) => !r.readAt).length;
  const markAll = markAllNotificationsRead.bind(null, ctx.school.slug, portal);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description={unread ? `${unread} unread notification${unread === 1 ? "" : "s"}.` : "You are all caught up."}
        actions={
          unread ? (
            <form action={markAll}>
              <Button type="submit" variant="outline" size="sm">
                <CheckCheck /> Mark all as read
              </Button>
            </form>
          ) : null
        }
      />
      <Panel>
        {rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center text-sm text-muted-foreground">
            <Bell className="mb-2 h-6 w-6" />
            Nothing here yet. Notifications about results, fees, messages and events will appear here.
          </div>
        ) : (
          <ul className="divide-y">
            {rows.map((n) => (
              <li key={n.id} className={cn("flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-start sm:justify-between", !n.readAt && "bg-[rgb(var(--brand) / 0.05)]")}>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {!n.readAt ? <span className="h-2 w-2 shrink-0 rounded-full bg-[rgb(var(--brand))]" aria-label="Unread" /> : null}
                    <p className="text-sm font-bold">{n.title}</p>
                    <Pill tone="brand">{pretty(n.type)}</Pill>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{n.body}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">{formatDateTime(n.createdAt)}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {n.link ? (
                    <Button asChild variant="outline" size="sm">
                      <Link href={n.link}>Open</Link>
                    </Button>
                  ) : null}
                  {!n.readAt ? (
                    <InlineAction action={markNotificationReadFormAction} fields={{ slug: ctx.school.slug, id: n.id }} label="Mark read" variant="ghost" />
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
