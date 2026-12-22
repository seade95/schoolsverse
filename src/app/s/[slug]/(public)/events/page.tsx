import type { Metadata } from "next";
import { and, asc, eq, gte, lt } from "drizzle-orm";
import { Clock, MapPin, CalendarDays } from "lucide-react";
import { requireTenant } from "@/lib/tenant";
import { getDb } from "@/db";
import { events } from "@/db/schema";
import { formatDateTime } from "@/lib/utils";
import { Img } from "@/components/img";
import { PageHero } from "@/components/tenant/page-hero";

export const metadata: Metadata = { title: "Events & calendar" };
export const dynamic = "force-dynamic";

export default async function EventsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requireTenant(slug);
  const base = `/s/${slug}`;
  const db = await getDb();
  const now = new Date();
  const [upcoming, past] = await Promise.all([
    db.select().from(events).where(and(eq(events.schoolId, ctx.school.id), gte(events.endsAt, now))).orderBy(asc(events.startsAt)),
    db.select().from(events).where(and(eq(events.schoolId, ctx.school.id), lt(events.endsAt, now))).orderBy(asc(events.startsAt)),
  ]);

  return (
    <main id="main">
      <PageHero base={base} schoolName={ctx.school.name} crumb="Events" eyebrow="School calendar" title="Events & important dates" subtitle="Academic activities, competitions, open days and celebrations — everything happening at our school." />
      <section className="py-14">
        <div className="sv-container">
          <h2 className="text-2xl font-extrabold tracking-tight">Upcoming events</h2>
          {upcoming.length ? (
            <div className="mt-6 space-y-5">
              {upcoming.map((ev) => {
                const d = new Date(ev.startsAt);
                const cover = ev.coverImage || "/images/gallery-arts.jpg";
                return (
                  <article key={ev.id} className="grid overflow-hidden rounded-3xl border bg-card shadow-soft sm:grid-cols-[220px_1fr]">
                    <Img src={cover} smSrc={cover.replace(".jpg", "-sm.jpg")} alt={ev.title} width={800} height={600} sizes="(max-width: 640px) 100vw, 220px" wrapperClassName="min-h-44" />
                    <div className="flex flex-col gap-4 p-6 sm:flex-row sm:items-start">
                      <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-[rgb(var(--brand))] text-[rgb(var(--brand-foreground))]">
                        <span className="text-[10px] font-bold uppercase tracking-wider opacity-85">{d.toLocaleString("en-NG", { month: "short", timeZone: "UTC" })}</span>
                        <span className="text-2xl font-extrabold leading-none">{d.toLocaleString("en-NG", { day: "numeric", timeZone: "UTC" })}</span>
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-lg font-extrabold tracking-tight">{ev.title}</h3>
                        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs font-semibold text-muted-foreground">
                          <span className="inline-flex items-center gap-1.5">
                            <Clock className="h-3.5 w-3.5" /> {formatDateTime(ev.startsAt)}{ev.endsAt ? ` – ${formatDateTime(ev.endsAt)}` : ""}
                          </span>
                          {ev.location ? (
                            <span className="inline-flex items-center gap-1.5">
                              <MapPin className="h-3.5 w-3.5" /> {ev.location}
                            </span>
                          ) : null}
                          <span className="inline-flex items-center gap-1.5 capitalize">
                            <CalendarDays className="h-3.5 w-3.5" /> {ev.audience.replace(/_/g, " ")}
                          </span>
                        </div>
                        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{ev.description}</p>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="mt-6 rounded-3xl border border-dashed p-10 text-center text-sm text-muted-foreground">There are no upcoming events scheduled right now. Please check back soon.</p>
          )}

          {past.length ? (
            <>
              <h2 className="mt-14 text-2xl font-extrabold tracking-tight">Past events</h2>
              <ul className="mt-6 divide-y rounded-3xl border bg-card shadow-soft">
                {past.slice(-8).reverse().map((ev) => (
                  <li key={ev.id} className="flex flex-col gap-1 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <span>
                      <span className="block text-sm font-bold">{ev.title}</span>
                      {ev.location ? <span className="block text-xs text-muted-foreground">{ev.location}</span> : null}
                    </span>
                    <span className="shrink-0 text-xs font-semibold text-muted-foreground">{formatDateTime(ev.startsAt)}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      </section>
    </main>
  );
}
