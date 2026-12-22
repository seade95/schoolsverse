import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, eq } from "drizzle-orm";
import { ArrowRight, CheckCircle2, GraduationCap, Quote, Target, Users } from "lucide-react";
import { requireTenant } from "@/lib/tenant";
import { getDb } from "@/db";
import { cmsContent, staff, testimonials } from "@/db/schema";
import { LEVELS } from "@/lib/levels";
import { Img } from "@/components/img";
import { PageHero } from "@/components/tenant/page-hero";
import { titleCase } from "@/lib/utils";

export const metadata: Metadata = { title: "About us" };
export const dynamic = "force-dynamic";

export default async function AboutPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requireTenant(slug);
  const { school } = ctx;
  const db = await getDb();
  const base = `/s/${slug}`;
  const [cmsRows, leadership, quotes] = await Promise.all([
    db.select().from(cmsContent).where(and(eq(cmsContent.schoolId, school.id), eq(cmsContent.isPublished, true))),
    db
      .select()
      .from(staff)
      .where(and(eq(staff.schoolId, school.id), eq(staff.status, "active")))
      .orderBy(asc(staff.createdAt))
      .limit(20),
    db.select().from(testimonials).where(eq(testimonials.schoolId, school.id)).orderBy(asc(testimonials.sortOrder)).limit(6),
  ]);
  const cms: Record<string, Record<string, unknown>> = {};
  for (const r of cmsRows) cms[r.section] = (r.contentJson ?? {}) as Record<string, unknown>;
  const about = (cms.about ?? {}) as { title?: string; body?: string };
  const why = ((cms.why ?? {}) as { items?: string[] }).items ?? [];
  const facilities = ((cms.facilities ?? {}) as { items?: string[] }).items ?? [];
  const bodyParas = (about.body || "").split(/\n\n+/).filter(Boolean);
  const leaders = leadership.filter((s) => /principal|head|admin|owner|director|vp|vice/i.test(s.jobTitle)).slice(0, 4);
  const featured = leaders.length ? leaders : leadership.slice(0, 4);
  const year = new Date().getFullYear();

  return (
    <main id="main">
      <PageHero
        base={base}
        schoolName={school.name}
        crumb="About us"
        eyebrow="Who we are"
        title={about.title || `About ${school.name}`}
        subtitle={school.motto ? `“${school.motto}” — the values that guide everything we do.` : undefined}
      />

      <section className="py-16">
        <div className="sv-container grid items-start gap-12 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            <div className="sv-prose max-w-none">
              {(bodyParas.length ? bodyParas : [`${school.name} is a centre of learning where every child is known, valued and challenged to reach their full potential.`]).map((p, i) => (
                <p key={i} className={i === 0 ? "text-lg leading-relaxed text-foreground/85" : undefined}>
                  {p}
                </p>
              ))}
            </div>
            {why.length ? (
              <div className="mt-10 grid gap-3.5 sm:grid-cols-2">
                {why.map((w) => (
                  <div key={w} className="flex items-start gap-2.5 rounded-2xl border bg-card p-4 shadow-soft">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[rgb(var(--brand))]" />
                    <span className="text-sm font-semibold leading-snug">{w}</span>
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          <aside className="space-y-6">
            <Img src="/images/gallery-arts.jpg" smSrc="/images/gallery-arts-sm.jpg" alt={`Creative arts at ${school.name}`} width={1200} height={800} sizes="(max-width: 1024px) 100vw, 40vw" wrapperClassName="rounded-3xl shadow-lift" />
            <div className="rounded-3xl border bg-card p-6 shadow-soft">
              <p className="text-xs font-bold uppercase tracking-wider text-[rgb(var(--brand))]">Our promise</p>
              <div className="mt-4 space-y-4">
                {[
                  { icon: Target, t: "Mission", d: "To nurture confident, creative and principled learners through excellent teaching and strong character formation." },
                  { icon: Users, t: "Community", d: "Teachers, parents and pupils work as partners so every child feels safe, seen and supported." },
                  { icon: GraduationCap, t: "Excellence", d: "High academic standards, rich co-curricular activities and preparation for national and international examinations." },
                ].map((x) => (
                  <div key={x.t} className="flex gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[rgb(var(--brand) / 0.1)] text-[rgb(var(--brand))]">
                      <x.icon className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-sm font-extrabold">{x.t}</p>
                      <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{x.d}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </section>

      {facilities.length ? (
        <section className="bg-milk-deep/50 py-16">
          <div className="sv-container">
            <p className="text-xs font-bold uppercase tracking-wider text-[rgb(var(--brand))]">Our campus</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight">Facilities that bring learning to life</h2>
            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {facilities.map((f) => (
                <div key={f} className="rounded-2xl border bg-card p-5 text-sm font-semibold shadow-soft">
                  {f}
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <section className="py-16">
        <div className="sv-container">
          <p className="text-xs font-bold uppercase tracking-wider text-[rgb(var(--brand))]">Our academic structure</p>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight">Levels we run</h2>
          <div className="mt-8 space-y-4">
            {ctx.levels.map((key) => {
              const def = LEVELS[key];
              return (
                <div key={key} className="grid gap-5 rounded-3xl border bg-card p-5 shadow-soft sm:grid-cols-[180px_1fr] sm:items-center">
                  <Img src={def.image} smSrc={def.image.replace(".jpg", "-sm.jpg")} alt={def.label} width={800} height={520} sizes="180px" wrapperClassName="rounded-2xl" />
                  <div>
                    <h3 className="text-lg font-extrabold tracking-tight">{def.label}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{def.description}</p>
                    <p className="mt-3 text-xs font-semibold text-muted-foreground">
                      Classes: <span className="text-foreground">{def.classes.join(" · ")}</span>
                    </p>
                    <p className="mt-1 text-xs font-semibold text-muted-foreground">
                      Assessment: <span className="text-foreground">{def.grading === "waec" ? "WAEC-style A1–F9 grading" : def.grading === "primary" ? "Primary A–F grading" : "Developmental milestone ratings"}</span>
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {featured.length ? (
        <section className="bg-milk-deep/50 py-16">
          <div className="sv-container">
            <p className="text-xs font-bold uppercase tracking-wider text-[rgb(var(--brand))]">Our people</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight">Leadership &amp; faculty</h2>
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {featured.map((s) => (
                <div key={s.id} className="rounded-3xl border bg-card p-6 text-center shadow-soft">
                  <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,rgb(var(--brand)),rgb(var(--brand-500)))] text-xl font-extrabold text-[rgb(var(--brand-foreground))]">
                    {s.firstName[0]}
                    {s.lastName[0]}
                  </span>
                  <p className="mt-4 text-sm font-extrabold">
                    {s.firstName} {s.lastName}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-[rgb(var(--brand))]">{s.jobTitle}</p>
                  {s.qualification ? <p className="mt-2 text-xs text-muted-foreground">{s.qualification}</p> : null}
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {quotes.length ? (
        <section className="py-16">
          <div className="sv-container">
            <p className="text-xs font-bold uppercase tracking-wider text-[rgb(var(--brand))]">In their own words</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight">What our community says</h2>
            <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {quotes.slice(0, 6).map((t) => (
                <figure key={t.id} className="rounded-3xl border bg-card p-6 shadow-soft">
                  <Quote className="h-6 w-6 text-[rgb(var(--brand) / 0.3)]" />
                  <blockquote className="mt-3 text-sm leading-relaxed text-muted-foreground">&ldquo;{t.quote}&rdquo;</blockquote>
                  <figcaption className="mt-4 text-sm">
                    <span className="font-extrabold">{t.author}</span>
                    <span className="text-muted-foreground"> · {titleCase(t.role)}</span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <section className="pb-4">
        <div className="sv-container">
          <div className="flex flex-col items-start justify-between gap-5 rounded-3xl border bg-card p-8 shadow-soft sm:flex-row sm:items-center">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight">Come and see {school.name} for yourself</h2>
              <p className="mt-1 text-sm text-muted-foreground">Applications for the {year}/{year + 1} session are open. We&rsquo;d love to meet your family.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href={`${base}/apply`} className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-[rgb(var(--brand))] px-5 text-sm font-bold text-[rgb(var(--brand-foreground))] shadow-glow">
                Apply now <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href={`${base}/contact`} className="inline-flex h-11 items-center rounded-xl border px-5 text-sm font-bold hover:bg-lightgreen-50">
                Contact us
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
