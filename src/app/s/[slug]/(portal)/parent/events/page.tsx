import { and, asc, eq, gte, lt } from "drizzle-orm";
import { CalendarDays, MapPin } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { PageHeader } from "@/components/ui/misc";
import { Panel, Pill } from "@/components/portal/ui";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function ParentEventsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, "parent");
  const db = await getDb();
  const schoolId = ctx.school.id;
  const now = new Date();

  const [upcoming, past] = await Promise.all([
    db.select().from(s.events).where(and(eq(s.events.schoolId, schoolId), gte(s.events.startsAt, now))).orderBy(asc(s.events.startsAt)),
    db.select().from(s.events).where(and(eq(s.events.schoolId, schoolId), lt(s.events.startsAt, now))).orderBy(asc(s.events.startsAt)).limit(10),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader title="School events" description={`${upcoming.length} upcoming event${upcoming.length === 1 ? "" : "s"} on the school calendar`} />

      <Panel title="Upcoming" description="Events, meetings and activities coming up">
        {upcoming.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-5 py-12 text-center">
            <CalendarDays className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm font-semibold">No upcoming events</p>
            <p className="text-xs text-muted-foreground">New events will appear here as soon as the school publishes them.</p>
          </div>
        ) : (
          <ul className="divide-y">
            {upcoming.map((e) => (
              <li key={e.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-bold">{e.title}</p>
                  {e.description ? <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{e.description}</p> : null}
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" /> {formatDateTime(e.startsAt)}{e.endsAt ? ` – ${formatDateTime(e.endsAt)}` : ""}</span>
                    {e.location ? <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {e.location}</span> : null}
                  </p>
                </div>
                <Pill tone={e.audience === "all" ? "brand" : "slate"}>{e.audience === "all" ? "All families" : e.audience}</Pill>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {past.length > 0 ? (
        <Panel title="Recently held" description="A look back at past events">
          <ul className="divide-y">
            {past.map((e) => (
              <li key={e.id} className="px-5 py-3">
                <p className="text-sm font-semibold">{e.title}</p>
                <p className="text-xs text-muted-foreground">{formatDateTime(e.startsAt)}{e.location ? ` · ${e.location}` : ""}</p>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}
    </div>
  );
}
