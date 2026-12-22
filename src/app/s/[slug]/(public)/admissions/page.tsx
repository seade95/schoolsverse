import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, eq, isNull } from "drizzle-orm";
import { ArrowRight, CalendarCheck, CheckCircle2, ClipboardList, FileCheck2, GraduationCap, MessageSquare, Search } from "lucide-react";
import { requireTenant } from "@/lib/tenant";
import { getDb } from "@/db";
import { academicSessions, feeStructures, terms } from "@/db/schema";
import { LEVELS, levelLabel } from "@/lib/levels";
import { formatDate, formatMoney } from "@/lib/utils";
import { PageHero } from "@/components/tenant/page-hero";
import { Img } from "@/components/img";

export const metadata: Metadata = { title: "Admissions" };
export const dynamic = "force-dynamic";

const STEPS = [
  { icon: ClipboardList, title: "1. Apply online", text: "Complete the short application form with your child's details. You'll receive a reference number instantly." },
  { icon: FileCheck2, title: "2. Submit documents", text: "Upload or bring the child's birth certificate, last report card and passport photographs to the school office." },
  { icon: CalendarCheck, title: "3. Entrance assessment / interview", text: "Depending on the level, your child will sit a short entrance assessment or attend a friendly interview with parents." },
  { icon: MessageSquare, title: "4. Admission decision", text: "Track your status online. Accepted pupils receive a provisional offer, and parents complete registration at the office." },
  { icon: GraduationCap, title: "5. Join the family", text: "Meet your child's form teacher, collect the uniform list and get portal access for results, fees and updates." },
];

const REQUIREMENTS = [
  "Completed online application form",
  "Birth certificate or age declaration",
  "Recent passport photographs (2 copies)",
  "Report card / transcript from previous school",
  "Transfer certificate (for secondary transfers)",
  "Up-to-date immunisation record (early years)",
];

export default async function AdmissionsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requireTenant(slug);
  const base = `/s/${slug}`;
  const db = await getDb();
  const currentSession = (await db.select().from(academicSessions).where(and(eq(academicSessions.schoolId, ctx.school.id), eq(academicSessions.isCurrent, true))).limit(1))[0];
  const termRows = currentSession ? await db.select().from(terms).where(eq(terms.sessionId, currentSession.id)).orderBy(asc(terms.sequence)) : [];
  const fees = await db
    .select()
    .from(feeStructures)
    .where(and(eq(feeStructures.schoolId, ctx.school.id), eq(feeStructures.isMandatory, true), isNull(feeStructures.classId)));
  const feeByLevel = new Map<string, { min: number; max: number; currency: string }>();
  for (const f of fees) {
    const cur = feeByLevel.get(f.level);
    if (!cur) feeByLevel.set(f.level, { min: f.amount, max: f.amount, currency: ctx.school.currency });
    else feeByLevel.set(f.level, { min: Math.min(cur.min, f.amount), max: Math.max(cur.max, f.amount), currency: cur.currency });
  }
  const open = ctx.school.status === "active";

  return (
    <main id="main">
      <PageHero
        base={base}
        schoolName={ctx.school.name}
        crumb="Admissions"
        eyebrow={open ? "Admissions are open" : "Admissions"}
        title="Admissions at a glance"
        subtitle="A simple, transparent admissions process for every level — from Creche to Senior Secondary. Apply online and track your child's status any time."
      />

      <section className="py-14">
        <div className="sv-container">
          <div className="flex flex-col items-start justify-between gap-4 rounded-3xl bg-[linear-gradient(135deg,rgb(var(--brand)),rgb(var(--brand-500)))] p-7 text-[rgb(var(--brand-foreground))] shadow-glow sm:flex-row sm:items-center">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight">Apply in minutes</h2>
              <p className="mt-1 text-sm opacity-85">Start your child&rsquo;s application today and receive an instant reference number.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href={`${base}/apply`} className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-white px-5 text-sm font-bold text-ink">
                Start application <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href={`${base}/apply/status`} className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-white/40 bg-white/10 px-5 text-sm font-bold text-white backdrop-blur hover:bg-white/20">
                <Search className="h-4 w-4" /> Track application
              </Link>
            </div>
          </div>

          <h2 className="mt-16 text-3xl font-extrabold tracking-tight">How to apply</h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {STEPS.map((s) => (
              <div key={s.title} className="rounded-3xl border bg-card p-5 shadow-soft">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[rgb(var(--brand) / 0.1)] text-[rgb(var(--brand))]">
                  <s.icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-sm font-extrabold">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-milk-deep/50 py-14">
        <div className="sv-container grid gap-10 lg:grid-cols-[1.2fr_0.8fr]">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight">Levels &amp; entry points</h2>
            <p className="mt-2 text-muted-foreground">Find the right class for your child. Each level has its own curriculum, assessment approach and pastoral care.</p>
            <div className="mt-7 overflow-hidden rounded-3xl border bg-card shadow-soft">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted/60 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3.5">Level</th>
                    <th className="hidden px-5 py-3.5 sm:table-cell">Classes</th>
                    <th className="px-5 py-3.5">Indicative fees / term</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {ctx.levels.map((key) => {
                    const def = LEVELS[key];
                    const fee = feeByLevel.get(key);
                    return (
                      <tr key={key}>
                        <td className="px-5 py-4 align-top">
                          <span className="font-extrabold">{def.label}</span>
                          <span className="mt-0.5 block text-xs text-muted-foreground sm:hidden">{def.classes.join(", ")}</span>
                        </td>
                        <td className="hidden px-5 py-4 align-top text-muted-foreground sm:table-cell">{def.classes.join(", ")}</td>
                        <td className="px-5 py-4 align-top font-semibold">
                          {fee ? (fee.min === fee.max ? formatMoney(fee.min, fee.currency) : `${formatMoney(fee.min, fee.currency)} – ${formatMoney(fee.max, fee.currency)}`) : "On request"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">Fees vary by class and are confirmed in your admission offer letter. Sibling discounts and instalment plans may be available — speak to the bursary.</p>
          </div>

          <aside className="space-y-6">
            <div className="overflow-hidden rounded-3xl border bg-card shadow-soft">
              <Img src="/images/level-primary.jpg" smSrc="/images/level-primary-sm.jpg" alt="Pupils in class" width={1200} height={800} sizes="(max-width: 1024px) 100vw, 40vw" />
              <div className="p-6">
                <h3 className="text-lg font-extrabold tracking-tight">What you&rsquo;ll need</h3>
                <ul className="mt-3 space-y-2">
                  {REQUIREMENTS.map((r) => (
                    <li key={r} className="flex items-start gap-2 text-sm text-muted-foreground">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[rgb(var(--brand))]" /> {r}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {currentSession ? (
              <div className="rounded-3xl border bg-card p-6 shadow-soft">
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-[rgb(var(--brand))]">{currentSession.name} academic calendar</h3>
                <ul className="mt-4 space-y-3">
                  {termRows.map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-3 text-sm">
                      <span className="font-bold">{t.name}</span>
                      <span className="text-right text-xs text-muted-foreground">
                        {formatDate(t.startDate)} – {formatDate(t.endDate)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </aside>
        </div>
      </section>

      <section className="py-14">
        <div className="sv-container">
          <h2 className="text-3xl font-extrabold tracking-tight">Still deciding? Talk to us.</h2>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Our admissions team can arrange a campus tour, answer questions about {ctx.levels.map((l) => levelLabel(l)).join(", ")} and help you choose the right class for your child.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href={`${base}/contact`} className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-[rgb(var(--brand))] px-5 text-sm font-bold text-[rgb(var(--brand-foreground))] shadow-glow">
              Contact admissions <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href={`${base}/about`} className="inline-flex h-11 items-center rounded-xl border px-5 text-sm font-bold hover:bg-lightgreen-50">
              Learn about our school
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
