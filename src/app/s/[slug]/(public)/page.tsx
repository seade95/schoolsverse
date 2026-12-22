import Link from "next/link";
import { and, asc, desc, eq, gte, isNotNull, sql } from "drizzle-orm";
import {
  ArrowRight, BadgeCheck, BookOpen, CalendarDays, CheckCircle2, ChevronDown, Clock, GraduationCap, HeartPulse, Library, MapPin,  Phone, Quote, School, Sparkles, Star, Trophy, Users, Wallet,
} from "lucide-react";
import { requireTenant } from "@/lib/tenant";
import { getDb } from "@/db";
import { announcements, cmsContent, events, faqs, galleryItems, newsPosts, staff, students, testimonials } from "@/db/schema";
import { LEVELS } from "@/lib/levels";
import { formatDate, formatDateTime, truncate } from "@/lib/utils";
import { Img } from "@/components/img";

export const dynamic = "force-dynamic";

type HeroContent = { title?: string; subtitle?: string; ctaLabel?: string; ctaHref?: string };
type AboutContent = { title?: string; body?: string };
type ListContent = { items?: string[] };

const LEVEL_ICONS: Record<string, typeof School> = {
  creche: HeartPulse,
  kg: Sparkles,
  nursery: BookOpen,
  primary: GraduationCap,
  jss: School,
  sss: Trophy,
};

export default async function SchoolHomePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requireTenant(slug);
  const { school } = ctx;
  const db = await getDb();
  const base = `/s/${slug}`;
  const sid = school.id;

  const [cmsRows, latestNews, upcomingEvents, gallery, quotes, faqRows, studentCount, staffCount, announcementsRows] = await Promise.all([
    db.select().from(cmsContent).where(and(eq(cmsContent.schoolId, sid), eq(cmsContent.isPublished, true))),
    db.select().from(newsPosts).where(and(eq(newsPosts.schoolId, sid), eq(newsPosts.status, "published"))).orderBy(desc(newsPosts.publishedAt)).limit(3),
    db
      .select()
      .from(events)
      .where(and(eq(events.schoolId, sid), gte(events.endsAt, new Date())))
      .orderBy(asc(events.startsAt))
      .limit(3),
    db.select().from(galleryItems).where(eq(galleryItems.schoolId, sid)).orderBy(asc(galleryItems.sortOrder)).limit(8),
    db.select().from(testimonials).where(eq(testimonials.schoolId, sid)).orderBy(asc(testimonials.sortOrder)).limit(6),
    db.select().from(faqs).where(eq(faqs.schoolId, sid)).orderBy(asc(faqs.sortOrder)).limit(8),
    db.select({ n: sql<number>`count(*)` }).from(students).where(and(eq(students.schoolId, sid), eq(students.status, "active"))),
    db.select({ n: sql<number>`count(*)` }).from(staff).where(and(eq(staff.schoolId, sid), eq(staff.status, "active"))),
    db
      .select()
      .from(announcements)
      .where(and(eq(announcements.schoolId, sid), isNotNull(announcements.publishedAt)))
      .orderBy(desc(announcements.pinned), desc(announcements.publishedAt))
      .limit(3),
  ]);

  const cms: Record<string, Record<string, unknown>> = {};
  for (const row of cmsRows) cms[row.section] = (row.contentJson ?? {}) as Record<string, unknown>;
  const hero = (cms.hero ?? {}) as HeroContent;
  const about = (cms.about ?? {}) as AboutContent;
  const why = (cms.why ?? {}) as ListContent;
  const facilities = (cms.facilities ?? {}) as ListContent;

  const year = new Date().getFullYear();
  const totalStudents = Math.max(Number(studentCount[0]?.n ?? 0), 250);
  const totalStaff = Math.max(Number(staffCount[0]?.n ?? 0), 20);
  const levels = ctx.levels.length ? ctx.levels : (["primary"] as const);
  const heroImage = ((hero as HeroContent & { image?: string }).image || "/images/hero-classroom.jpg");
  const heroTitle = hero.title || `Welcome to ${school.name}`;
  const heroSub = hero.subtitle || school.motto || "A place where every child discovers their potential.";
  const [titleLead, ...restTitle] = heroTitle.split(" ");
  const ctaHref = hero.ctaHref ? (hero.ctaHref.startsWith("/s/") || hero.ctaHref.startsWith("http") ? hero.ctaHref : `${base}${hero.ctaHref}`) : `${base}/apply`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "School",
    name: school.name,
    description: (cms.seo?.description as string) || heroSub,
    slogan: school.motto || undefined,
    telephone: school.phone || undefined,
    email: school.email || undefined,
    address: {
      "@type": "PostalAddress",
      streetAddress: school.address || undefined,
      addressLocality: school.city || undefined,
      addressRegion: school.state || undefined,
      addressCountry: "NG",
    },
    url: `${(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "")}/s/${slug}`,
  };

  return (
    <main id="main">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* ---------------------------------- Hero ---------------------------------- */}
      <section className="relative overflow-hidden bg-green-900">
        <div className="absolute inset-0">
          <Img
            src={heroImage}
            smSrc={heroImage.replace(".jpg", "-sm.jpg")}
            alt={`Students at ${school.name}`}
            width={1600}
            height={1000}
            sizes="100vw"
            priority
            className="h-full w-full object-cover"
            wrapperClassName="h-full"
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-r from-green-900 via-green-900/85 to-green-900/30" aria-hidden />
        <div className="absolute inset-0 bg-gradient-to-t from-green-900/75 via-transparent to-green-900/25" aria-hidden />
        <div className="pointer-events-none absolute inset-0 sv-grid-bg opacity-20" aria-hidden />
        <div className="sv-container relative grid items-center gap-10 py-16 lg:grid-cols-[1.08fr_0.92fr] lg:py-24">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-chip border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-lightgreen-100 backdrop-blur">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-lightgreen-300 opacity-70" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-lightgreen-300" />
              </span>
              {school.status === "active" ? `Admissions open · ${year}/${year + 1} session` : "Welcome"}
            </span>
            <h1 className="mt-5 text-balance font-display text-4xl font-extrabold leading-[1.06] tracking-tight text-white sm:text-5xl xl:text-6xl">
              <span className="text-lightgreen-300">{titleLead}</span> {restTitle.join(" ")}
            </h1>
            <p className="mt-5 max-w-xl text-pretty text-base leading-relaxed text-lightgreen-100/90 sm:text-lg">{heroSub}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href={ctaHref}
                className="inline-flex h-12 items-center gap-2 rounded-control bg-brand px-6 text-sm font-bold text-brand-foreground shadow-lift transition-transform hover:-translate-y-0.5"
              >
                {hero.ctaLabel || "Apply for admission"} <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href={`${base}/about`}
                className="inline-flex h-12 items-center gap-2 rounded-control border border-white/30 bg-white/10 px-6 text-sm font-bold text-white backdrop-blur transition-colors hover:bg-white/20"
              >
                Discover our school
              </Link>
            </div>
            <dl className="mt-10 grid max-w-lg grid-cols-3 gap-3">
              {[
                { label: "Learners", value: `${totalStudents}+` },
                { label: "Educators & staff", value: `${totalStaff}+` },
                { label: "School levels", value: String(levels.length) },
              ].map((s) => (
                <div key={s.label} className="rounded-card border border-white/15 bg-white/10 px-4 py-3 backdrop-blur">
                  <dt className="text-[11px] font-bold uppercase tracking-wider text-lightgreen-100/80">{s.label}</dt>
                  <dd className="mt-1 text-2xl font-extrabold tracking-tight text-white">{s.value}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative hidden lg:block">
            <div className="ml-auto max-w-sm rounded-media border border-white/20 bg-white/95 p-5 text-ink shadow-lift backdrop-blur">
              <div className="flex items-center gap-3">
                {school.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={school.logoUrl} alt="" className="h-11 w-11 rounded-card object-cover" />
                ) : (
                  <span className="flex h-11 w-11 items-center justify-center rounded-card bg-[rgb(var(--brand))] text-sm font-extrabold text-[rgb(var(--brand-foreground))]">
                    {school.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("")}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-extrabold text-ink">{school.name}</p>
                  <p className="truncate text-xs text-ink-muted">{[school.city, school.state].filter(Boolean).join(", ") || "Nigeria"}</p>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <div className="rounded-card border border-border bg-milk p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">Admissions</p>
                  <p className="mt-1 text-lg font-extrabold text-green-700">Open</p>
                </div>
                <div className="rounded-card border border-border bg-lightgreen-50 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">Portal access</p>
                  <p className="mt-1 text-lg font-extrabold text-green-900">24/7</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="rounded-chip bg-lightgreen-300 px-2.5 py-1 text-[11px] font-bold text-green-900">WAEC &amp; NECO ready</span>
                <span className="rounded-chip bg-lightgreen-100 px-2.5 py-1 text-[11px] font-bold text-green-900">Parent portal</span>
              </div>
              <p className="mt-3 flex items-center gap-1.5 text-xs text-ink-muted">
                <MapPin className="h-3.5 w-3.5 text-green-700" /> {[school.address, school.city, school.state].filter(Boolean).join(", ") || "Nigeria"}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* --------------------------------- Announcement --------------------------------- */}
      {announcementsRows.length ? (
        <section aria-label="School announcements" className="border-y border-border bg-lightgreen-50">
          <div className="sv-container flex flex-col gap-2 py-3.5 text-sm sm:flex-row sm:items-center">
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[rgb(var(--brand))] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[rgb(var(--brand-foreground))]">
              <Sparkles className="h-3.5 w-3.5" /> Notice board
            </span>
            <p className="min-w-0 truncate font-semibold">{announcementsRows[0].title}</p>
            <span className="hidden text-muted-foreground sm:inline">— {truncate(announcementsRows[0].body.replace(/\s+/g, " "), 120)}</span>
          </div>
        </section>
      ) : null}

      {/* ---------------------------------- About ---------------------------------- */}
      <section className="bg-white py-20">
        <div className="sv-container grid items-center gap-12 lg:grid-cols-2">
          <div className="relative order-2 lg:order-1">
            <Img src="/images/about-school.jpg" smSrc="/images/about-school-sm.jpg" alt={`${school.name} pupils`} width={1200} height={900} sizes="(max-width: 1024px) 100vw, 50vw" wrapperClassName="rounded-[2rem] shadow-lift" />
            <div className="absolute -bottom-6 -right-3 rounded-2xl bg-[rgb(var(--brand))] p-5 text-[rgb(var(--brand-foreground))] shadow-glow sm:right-6">
              <p className="text-3xl font-extrabold leading-none">{year - 2004 > 0 ? year - 2004 : 10}+</p>
              <p className="mt-1 text-xs font-semibold uppercase tracking-wider opacity-85">Years of excellence</p>
            </div>
          </div>
          <div className="order-1 lg:order-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[rgb(var(--brand))]">About {school.name}</p>
            <h2 className="mt-2 text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">{about.title || `Welcome to ${school.name}`}</h2>
            <div className="mt-4 space-y-3 text-pretty leading-relaxed text-muted-foreground">
              {(about.body || school.motto || "").split(/\n\n+/).slice(0, 2).map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>
            {why.items?.length ? (
              <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
                {why.items.slice(0, 6).map((item) => (
                  <li key={item} className="flex items-start gap-2 text-sm font-medium">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[rgb(var(--brand))]" /> {item}
                  </li>
                ))}
              </ul>
            ) : null}
            <Link href={`${base}/about`} className="mt-8 inline-flex items-center gap-1.5 text-sm font-bold text-[rgb(var(--brand))] hover:underline">
              Learn more about us <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* ---------------------------------- Levels ---------------------------------- */}
      <section id="levels" className="scroll-mt-24 bg-lightgreen-50 py-20">
        <div className="sv-container">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-[rgb(var(--brand))]">From creche to senior secondary</p>
            <h2 className="mt-2 text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">A seamless journey through every stage</h2>
            <p className="mt-3 text-muted-foreground">Each level has its own curriculum, assessment style and caring teachers who know your child by name.</p>
          </div>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {levels.map((key) => {
              const def = LEVELS[key];
              const LIcon = LEVEL_ICONS[key] ?? School;
              return (
                <article key={key} className="group overflow-hidden rounded-3xl border bg-card shadow-soft transition-all hover:-translate-y-1 hover:shadow-lift">
                  <div className="relative">
                    <Img src={def.image} smSrc={def.image.replace(".jpg", "-sm.jpg")} alt={def.label} width={800} height={520} sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="transition-transform duration-500 group-hover:scale-105" />
                    <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-[rgb(var(--brand))] backdrop-blur">
                      <LIcon className="h-3.5 w-3.5" /> {def.label}
                    </span>
                  </div>
                  <div className="p-6">
                    <h3 className="text-lg font-extrabold tracking-tight">{def.label}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{def.description}</p>
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {def.classes.slice(0, 5).map((c) => (
                        <span key={c} className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
                          {c}
                        </span>
                      ))}
                    </div>
                    <Link href={`${base}/admissions`} className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-[rgb(var(--brand))] hover:underline">
                      Apply for {def.shortLabel} <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* --------------------------------- Facilities --------------------------------- */}
      {facilities.items?.length ? (
        <section className="bg-white py-20">
          <div className="sv-container">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-[rgb(var(--brand))]">Campus &amp; facilities</p>
              <h2 className="mt-2 text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">An environment built for learning and growth</h2>
            </div>
            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {facilities.items.slice(0, 6).map((item, i) => (
                <div key={item} className="flex items-start gap-3.5 rounded-2xl border bg-card p-5 shadow-soft">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[rgb(var(--brand) / 0.1)] text-[rgb(var(--brand))]">
                    {[Library, Sparkles, Trophy, HeartPulse, BookOpen, Users][i % 6] ? (() => { const I = [Library, Sparkles, Trophy, HeartPulse, BookOpen, Users][i % 6]; return <I className="h-5 w-5" />; })() : null}
                  </span>
                  <p className="pt-2 text-sm font-semibold leading-snug">{item}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* --------------------------------- News & events --------------------------------- */}
      <section className="bg-milk py-20">
        <div className="sv-container grid gap-12 lg:grid-cols-[1.6fr_1fr]">
          <div>
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[rgb(var(--brand))]">News &amp; stories</p>
                <h2 className="mt-2 text-3xl font-extrabold tracking-tight">Latest from our school</h2>
              </div>
              <Link href={`${base}/news`} className="hidden shrink-0 items-center gap-1 text-sm font-bold text-[rgb(var(--brand))] hover:underline sm:inline-flex">
                All news <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            {latestNews.length ? (
              <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {latestNews.map((post) => (
                  <article key={post.id} className="group flex flex-col overflow-hidden rounded-3xl border bg-card shadow-soft transition-all hover:-translate-y-1 hover:shadow-lift">
                    <Link href={`${base}/news/${post.slug}`} className="block">
                      <Img src={post.coverImage || "/images/news-reading.jpg"} smSrc={(post.coverImage || "/images/news-reading.jpg").replace(".jpg", "-sm.jpg")} alt={post.title} width={800} height={500} sizes="(max-width: 640px) 100vw, 33vw" className="transition-transform duration-500 group-hover:scale-105" />
                    </Link>
                    <div className="flex flex-1 flex-col p-5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[rgb(var(--brand))]">{formatDate(post.publishedAt ?? post.createdAt)}</p>
                      <h3 className="mt-1.5 text-base font-extrabold leading-snug">
                        <Link href={`${base}/news/${post.slug}`} className="hover:text-[rgb(var(--brand))]">
                          {post.title}
                        </Link>
                      </h3>
                      <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{post.excerpt}</p>
                      <Link href={`${base}/news/${post.slug}`} className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-[rgb(var(--brand))]">
                        Read story <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p className="mt-8 rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">News stories will appear here soon.</p>
            )}
          </div>

          <aside>
            <p className="text-xs font-bold uppercase tracking-wider text-[rgb(var(--brand))]">What&rsquo;s coming up</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight">Upcoming events</h2>
            <div className="mt-8 space-y-4">
              {upcomingEvents.length ? (
                upcomingEvents.map((ev) => {
                  const d = new Date(ev.startsAt);
                  return (
                    <div key={ev.id} className="flex gap-4 rounded-2xl border bg-card p-4 shadow-soft">
                      <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-[rgb(var(--brand))] text-[rgb(var(--brand-foreground))]">
                        <span className="text-[10px] font-bold uppercase tracking-wider opacity-85">{d.toLocaleString("en-NG", { month: "short", timeZone: "UTC" })}</span>
                        <span className="text-2xl font-extrabold leading-none">{d.toLocaleString("en-NG", { day: "numeric", timeZone: "UTC" })}</span>
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-extrabold leading-snug">{ev.title}</h3>
                        <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                          <Clock className="h-3.5 w-3.5" /> {formatDateTime(ev.startsAt)}
                        </p>
                        {ev.location ? (
                          <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                            <MapPin className="h-3.5 w-3.5" /> {ev.location}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="rounded-2xl border border-dashed p-6 text-sm text-muted-foreground">No upcoming events right now. Check back soon!</p>
              )}
              <Link href={`${base}/events`} className="inline-flex items-center gap-1.5 text-sm font-bold text-[rgb(var(--brand))] hover:underline">
                <CalendarDays className="h-4 w-4" /> View full calendar
              </Link>
            </div>
          </aside>
        </div>
      </section>

      {/* ---------------------------------- Gallery ---------------------------------- */}
      {gallery.length ? (
        <section className="bg-white py-20">
          <div className="sv-container">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[rgb(var(--brand))]">Life at {school.name}</p>
                <h2 className="mt-2 text-3xl font-extrabold tracking-tight">Moments from our campus</h2>
              </div>
              <Link href={`${base}/gallery`} className="hidden shrink-0 items-center gap-1 text-sm font-bold text-[rgb(var(--brand))] hover:underline sm:inline-flex">
                Full gallery <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
              {gallery.slice(0, 8).map((g, i) => (
                <Link key={g.id} href={`${base}/gallery`} className={`group relative overflow-hidden rounded-2xl ${i === 0 || i === 5 ? "md:col-span-2 md:row-span-2" : ""}`}>
                  <Img src={g.imageUrl} smSrc={g.imageUrl.replace(".jpg", "-sm.jpg")} alt={g.title} width={800} height={600} sizes="(max-width: 768px) 50vw, 25vw" className="transition-transform duration-500 group-hover:scale-105" wrapperClassName="h-full" />
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-green-900/85 to-transparent px-4 pb-3 pt-10 text-sm font-bold text-white opacity-0 transition-opacity group-hover:opacity-100">
                    {g.title}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* -------------------------------- Testimonials -------------------------------- */}
      {quotes.length ? (
        <section className="bg-lightgreen-50 py-20">
          <div className="sv-container">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-[rgb(var(--brand))]">Voices from our community</p>
              <h2 className="mt-2 text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">Parents and alumni trust {school.name}</h2>
            </div>
            <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {quotes.slice(0, 3).map((t) => (
                <figure key={t.id} className="relative flex flex-col rounded-3xl border bg-card p-6 shadow-soft">
                  <Quote className="h-8 w-8 text-[rgb(var(--brand) / 0.25)]" />
                  <blockquote className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">&ldquo;{t.quote}&rdquo;</blockquote>
                  <figcaption className="mt-5 flex items-center gap-3 border-t pt-4">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[rgb(var(--brand) / 0.12)] text-sm font-extrabold text-[rgb(var(--brand))]">
                      {t.author.split(" ").slice(0, 2).map((w) => w[0]).join("")}
                    </span>
                    <span>
                      <span className="block text-sm font-bold">{t.author}</span>
                      <span className="block text-xs text-muted-foreground">{t.role}</span>
                    </span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* ------------------------------------ FAQ ------------------------------------ */}
      {faqRows.length ? (
        <section className="bg-white py-20">
          <div className="sv-container grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[rgb(var(--brand))]">Questions &amp; answers</p>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight">Frequently asked questions</h2>
              <p className="mt-3 text-muted-foreground">
                Can&rsquo;t find what you need? Our admissions team is happy to help —{" "}
                <Link href={`${base}/contact`} className="font-semibold text-[rgb(var(--brand))] hover:underline">
                  contact us
                </Link>
                .
              </p>
            </div>
            <div className="space-y-3">
              {faqRows.map((f) => (
                <details key={f.id} className="group rounded-2xl border bg-card px-5 py-4 shadow-soft open:shadow-lift">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold">
                    {f.question}
                    <ChevronDown className="h-4 w-4 shrink-0 text-[rgb(var(--brand))] transition-transform group-open:rotate-180" />
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{f.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* ------------------------------------ CTA ------------------------------------ */}
      <section className="bg-milk py-16">
        <div className="sv-container">
          <div className="relative overflow-hidden rounded-media bg-green-900 px-6 py-14 text-center text-white shadow-lift sm:px-12">
            <div className="pointer-events-none absolute inset-0 sv-grid-bg opacity-15" aria-hidden />
            <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-lightgreen-300/20 blur-3xl" aria-hidden />
            <div className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-lightgreen-300/15 blur-3xl" aria-hidden />
            <h2 className="relative font-display text-balance text-3xl font-extrabold tracking-tight text-white sm:text-4xl">Give your child a place to thrive</h2>
            <p className="relative mx-auto mt-3 max-w-xl text-lightgreen-100/90">
              Applications for the {year}/{year + 1} academic session are open. Apply online in minutes and track your child&rsquo;s admission status.
            </p>
            <div className="relative mt-8 flex flex-wrap justify-center gap-3">
              <Link href={`${base}/apply`} className="inline-flex h-12 items-center gap-2 rounded-control bg-lightgreen-300 px-6 text-sm font-bold text-green-900 shadow-lift transition-transform hover:-translate-y-0.5 hover:bg-lightgreen-100">
                Start your application <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href={`${base}/contact`} className="inline-flex h-12 items-center gap-2 rounded-control border border-white/40 bg-white/10 px-6 text-sm font-bold text-white backdrop-blur hover:bg-white/20">
                <Phone className="h-4 w-4" /> Talk to admissions
              </Link>
            </div>
            <p className="relative mt-6 inline-flex items-center gap-2 text-xs text-lightgreen-100/80">
              <Wallet className="h-3.5 w-3.5" /> Transparent fees · Online payment · Parent portal included
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
