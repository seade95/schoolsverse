"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight, BarChart3, Baby, BookOpen, Bus, CalendarDays, Check, CheckCircle2, ChevronDown, ClipboardCheck, CreditCard, FileText,
  Globe, GraduationCap, HeartPulse, Landmark, Layers, Library, Lock, Mail, MapPin, MessageSquare, MonitorPlay, Palette, Phone, Quote,
  Receipt, School, ShieldCheck, Smartphone, Sparkles, Star, Timer, Trophy, UserCheck, Users, Wallet, Zap, type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Img } from "@/components/img";
import { Logo } from "@/components/logo";
import { BRAND } from "@/config/brand";
import { LEVELS, LEVEL_KEYS } from "@/lib/levels";
import { formatMoney } from "@/lib/utils";

/* --------------------------------- shared --------------------------------- */

function Reveal({ children, delay = 0, className }: { children: React.ReactNode; delay?: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-70px" }}
      transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

function SectionHeading({ eyebrow, title, description, center = true }: { eyebrow: string; title: React.ReactNode; description?: string; center?: boolean }) {
  return (
    <div className={center ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[hsl(var(--brand)/0.25)] bg-[hsl(var(--brand)/0.07)] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[hsl(var(--brand))]">
        {eyebrow}
      </span>
      <h2 className="mt-4 text-balance text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-[2.6rem] lg:leading-[1.1]">{title}</h2>
      {description ? <p className="mt-4 text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">{description}</p> : null}
    </div>
  );
}

/* ----------------------------- 2. Trust strip ----------------------------- */

const TRUST = [
  { icon: Lock, title: "Isolated by design", text: "Every school's data lives behind strict tenant scoping." },
  { icon: CreditCard, title: "Paystack & Flutterwave", text: "Online fees, bank transfers and instant receipts." },
  { icon: ShieldCheck, title: "Secure by default", text: "Hashed passwords, RBAC, audit trails, rate limits." },
  { icon: Smartphone, title: "Works on any phone", text: "Installable PWA for teachers and parents on the go." },
] as const;

export function TrustStrip() {
  return (
    <section className="border-y bg-card/60 py-8" aria-label="Why schools trust Schoolsverse">
      <div className="sv-container grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {TRUST.map((t, i) => (
          <Reveal key={t.title} delay={i * 0.06} className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[hsl(var(--brand)/0.1)] text-[hsl(var(--brand))]">
              <t.icon className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-bold">{t.title}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{t.text}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------ 3. Features ------------------------------ */

const FEATURES: { icon: LucideIcon; title: string; text: string; tone: string }[] = [
  { icon: Users, title: "Students & admissions", text: "Online applications, entrance exams, interviews, automatic admission numbers and QR ID cards.", tone: "from-indigo-500 to-violet-500" },
  { icon: ClipboardCheck, title: "Attendance", text: "One-tap class registers, absence alerts to parents by SMS and email, and term attendance summaries.", tone: "from-emerald-500 to-teal-500" },
  { icon: GraduationCap, title: "Results & report cards", text: "CA + exam entry with automatic WAEC (A1â€“F9), primary (Aâ€“F) and developmental ratings, then printable PDF report cards.", tone: "from-amber-500 to-orange-500" },
  { icon: Wallet, title: "Fees & accounting", text: "Fee structures per level, automatic invoices, Paystack/Flutterwave, bank transfer proof, receipts and expenses.", tone: "from-sky-500 to-blue-600" },
  { icon: MonitorPlay, title: "CBT & e-learning", text: "Timed computer-based tests with shuffling and auto-marking, assignments, lesson notes and a resource library.", tone: "from-fuchsia-500 to-pink-500" },
  { icon: MessageSquare, title: "Communication", text: "Announcements, parentâ€“teacher threads, and in-app notifications delivered over email and SMS.", tone: "from-rose-500 to-red-500" },
  { icon: Layers, title: "Timetable & academics", text: "Classes, arms, subjects and a conflict-free timetable generator for every arm and teacher.", tone: "from-violet-500 to-indigo-600" },
  { icon: BookOpen, title: "Library & operations", text: "Library lending, inventory, transport routes, hostels, sick bay and discipline records in one place.", tone: "from-teal-500 to-cyan-600" },
  { icon: Globe, title: "Website CMS", text: "A branded school homepage with news, events, gallery, testimonials, FAQs, SEO tags and online admissions.", tone: "from-orange-500 to-amber-500" },
];

export function Features() {
  return (
    <section id="features" className="py-20 sm:py-28" aria-labelledby="features-title">
      <div className="sv-container">
        <SectionHeading
          eyebrow="Everything connected"
          title={<span id="features-title">One platform for every part of your school</span>}
          description="Stop juggling paper registers, Excel score sheets and WhatsApp groups. Schoolsverse connects every department and every person in real time."
        />
        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <Reveal key={f.title} delay={(i % 3) * 0.07}>
              <article className="group relative h-full overflow-hidden rounded-2xl border bg-card p-6 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-lift">
                <div className={`mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${f.tone} text-ink shadow-md`}>
                  <f.icon className="h-6 w-6" />
                </div>
                <h3 className="text-lg font-bold tracking-tight">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.text}</p>
                <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-[hsl(var(--brand)/0.08)] transition-transform duration-500 group-hover:scale-[2.2]" aria-hidden />
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------- 4. Levels ------------------------------- */

const LEVEL_ORDER = ["creche", "kg", "nursery", "primary", "jss", "sss"] as const;
const LEVEL_META: Record<(typeof LEVEL_ORDER)[number], { icon: LucideIcon; groups: string }> = {
  creche: { icon: Baby, groups: "" },
  kg: { icon: Sparkles, groups: "KG 1 â€“ KG 2" },
  nursery: { icon: Palette, groups: "Nursery 1 â€“ 2" },
  primary: { icon: BookOpen, groups: "Primary 1 â€“ 6" },
  jss: { icon: Layers, groups: "JSS 1 â€“ 3" },
  sss: { icon: GraduationCap, groups: "SS 1 â€“ 3 Â· Science, Arts & Commercial" },
};

export function LevelsSection() {
  const [active, setActive] = React.useState<(typeof LEVEL_ORDER)[number]>("primary");
  const def = LEVELS[active];
  const reduce = useReducedMotion();
  return (
    <section id="levels" className="relative overflow-hidden border-y bg-muted/30 py-20 sm:py-28" aria-labelledby="levels-title">
      <div className="sv-container">
        <SectionHeading
          eyebrow="From creche to SS 3"
          title={<span id="levels-title">Built for the way Nigerian schools really work</span>}
          description="Each level brings its own classes, subjects, grading system and report card template. Enable only the levels your school runs â€” the whole platform adapts."
        />
        <div className="mt-12 flex flex-wrap justify-center gap-2" role="tablist" aria-label="Education levels">
          {LEVEL_ORDER.map((key) => (
            <button
              key={key}
              role="tab"
              aria-selected={active === key}
              onClick={() => setActive(key)}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition-all ${
                active === key
                  ? "bg-[hsl(var(--brand))] text-white shadow-glow"
                  : "border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {LEVELS[key].label}
            </button>
          ))}
        </div>

        <div className="mt-10 grid items-center gap-8 lg:grid-cols-2 lg:gap-12">
          <AnimatePresence mode="wait">
            <motion.div
              key={active}
              initial={reduce ? false : { opacity: 0, x: -18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduce ? undefined : { opacity: 0, x: 18 }}
              transition={{ duration: 0.3 }}
              className="relative"
            >
              <div className="absolute -inset-3 -z-10 rounded-[2rem] bg-[linear-gradient(135deg,hsl(var(--brand)/0.25),hsl(var(--tenant-accent)/0.25))] blur-2xl" aria-hidden />
              <Img
                src={def.image}
                smSrc={def.image.replace(".jpg", "-sm.jpg")}
                alt={`${def.label} pupils at school`}
                width={1200}
                height={800}
                sizes="(max-width: 1024px) 92vw, 560px"
                wrapperClassName="rounded-3xl border shadow-lift"
              />
              <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-background/90 px-3 py-1.5 text-xs font-bold shadow-sm backdrop-blur">
                <Star className="h-3.5 w-3.5 text-[hsl(var(--tenant-accent))]" /> {def.label}
              </span>
            </motion.div>
          </AnimatePresence>

          <AnimatePresence mode="wait">
            <motion.div
              key={active}
              initial={reduce ? false : { opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduce ? undefined : { opacity: 0, x: -18 }}
              transition={{ duration: 0.3 }}
            >
              <h3 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{def.label}</h3>
              <p className="mt-3 text-base leading-relaxed text-muted-foreground">{def.description}</p>
              <dl className="mt-6 grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border bg-card p-4">
                  <dt className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Classes</dt>
                  <dd className="mt-1 text-sm font-semibold">{def.classes.join(" Â· ")}</dd>
                </div>
                <div className="rounded-2xl border bg-card p-4">
                  <dt className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Grading &amp; report</dt>
                  <dd className="mt-1 text-sm font-semibold">
                    {def.grading === "waec" ? "WAEC-style A1â€“F9" : def.grading === "primary" ? "Primary Aâ€“F + CA/exam" : "Developmental ratings 1â€“4"}
                  </dd>
                </div>
              </dl>
              <ul className="mt-6 grid gap-2 sm:grid-cols-2" aria-label={`${def.label} subjects`}>
                {def.subjects.slice(0, 8).map((sub) => (
                  <li key={sub.code} className="flex items-center gap-2 text-sm text-foreground/90">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[hsl(var(--brand))]" /> {sub.name}
                  </li>
                ))}
              </ul>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------- 5. Portals ------------------------------- */

const PORTALS: { key: string; name: string; href: string; image: string; color: string; points: string[] }[] = [
  { key: "admin", name: "Admin & Bursary", href: "/s/demo/admin", image: "/images/portal-admin.jpg", color: "from-indigo-500 to-violet-600", points: ["Live enrolment, attendance and fee collection dashboard", "Admissions pipeline from application to enrolment", "Results approval & publishing workflow", "Expense tracking, reports and audit log"] },
  { key: "teacher", name: "Teacher Portal", href: "/s/demo/teacher", image: "/images/portal-teacher.jpg", color: "from-emerald-500 to-teal-600", points: ["Mark attendance from your phone in seconds", "Enter CA and exam scores with live grade calculation", "Assignments, lesson notes and CBT exams", "Your timetable and class lists at a glance"] },
  { key: "student", name: "Student Portal", href: "/s/demo/student", image: "/images/portal-student.jpg", color: "from-amber-500 to-orange-600", points: ["See published results and download your report card", "Take CBT tests and track assignment deadlines", "Check your timetable and library loans", "Access learning resources anytime"] },
  { key: "parent", name: "Parent Portal", href: "/s/demo/parent", image: "/images/portal-parent.jpg", color: "from-rose-500 to-pink-600", points: ["Everything about all your children in one place", "Pay fees online and get instant receipts", "View results, attendance and report cards", "Message teachers directly"] },
];

export function PortalsSection() {
  const [active, setActive] = React.useState(PORTALS[0]);
  const reduce = useReducedMotion();
  return (
    <section id="portals" className="py-20 sm:py-28" aria-labelledby="portals-title">
      <div className="sv-container">
        <SectionHeading
          eyebrow="Four connected portals"
          title={<span id="portals-title">Every person gets the portal made for them</span>}
          description="One school account, four tailored experiences. Role-based access guarantees everyone sees exactly what they should â€” and nothing more."
        />
        <div className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" role="tablist" aria-label="Portals">
          {PORTALS.map((p) => (
            <button
              key={p.key}
              role="tab"
              aria-selected={active.key === p.key}
              onClick={() => setActive(p)}
              className={`rounded-2xl border p-4 text-left transition-all ${
                active.key === p.key ? "border-transparent bg-card shadow-lift ring-2 ring-[hsl(var(--brand))]" : "bg-card/60 hover:bg-card"
              }`}
            >
              <span className={`inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br ${p.color} text-white`}>
                {p.key === "admin" ? <School className="h-4.5 w-4.5" /> : p.key === "teacher" ? <BookOpen className="h-4.5 w-4.5" /> : p.key === "student" ? <GraduationCap className="h-4.5 w-4.5" /> : <Users className="h-4.5 w-4.5" />}
              </span>
              <p className="mt-3 font-bold">{p.name}</p>
              <p className="text-xs text-muted-foreground">See it live in the demo â†’</p>
            </button>
          ))}
        </div>

        <div className="mt-8 grid items-center gap-8 rounded-3xl border bg-card p-5 shadow-soft sm:p-8 lg:grid-cols-2">
          <AnimatePresence mode="wait">
            <motion.div key={active.key + "-img"} initial={reduce ? false : { opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={reduce ? undefined : { opacity: 0 }} transition={{ duration: 0.28 }}>
              <Img
                src={active.image}
                smSrc={active.image.replace(".jpg", "-sm.jpg")}
                alt={`${active.name} in action`}
                width={1200}
                height={800}
                sizes="(max-width: 1024px) 92vw, 560px"
                wrapperClassName="rounded-2xl border shadow-lift"
              />
            </motion.div>
          </AnimatePresence>
          <AnimatePresence mode="wait">
            <motion.div key={active.key + "-txt"} initial={reduce ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? undefined : { opacity: 0 }} transition={{ duration: 0.28 }}>
              <h3 className="text-2xl font-extrabold tracking-tight">{active.name}</h3>
              <ul className="mt-5 space-y-3">
                {active.points.map((pt) => (
                  <li key={pt} className="flex items-start gap-2.5 text-sm leading-relaxed">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[hsl(var(--brand)/0.12)] text-[hsl(var(--brand))]">
                      <Check className="h-3 w-3" />
                    </span>
                    {pt}
                  </li>
                ))}
              </ul>
              <div className="mt-7 flex flex-wrap gap-3">
                <Button asChild variant="gradient">
                  <Link href={active.href}>
                    Open the demo {active.name} <ArrowRight />
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <Link href="/login">Login to my school</Link>
                </Button>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}

/* ----------------------------- 6. How it works ----------------------------- */

const STEPS = [
  { n: "01", title: "Create your school", text: "Sign up in under a minute and pick your school address, like sunrise.schoolsverse.app." },
  { n: "02", title: "Complete guided setup", text: "Choose your levels, brand colours, academic calendar, classes and subjects â€” resume any time." },
  { n: "03", title: "Invite your team", text: "Add teachers, bursars and registrars with the right roles. Parents and students get portal accounts." },
  { n: "04", title: "Go live", text: "Publish your branded website, open admissions and start running your school from one place." },
];

export function HowItWorks() {
  return (
    <section id="how" className="border-y bg-muted/30 py-20 sm:py-28" aria-labelledby="how-title">
      <div className="sv-container">
        <SectionHeading eyebrow="Live in a day" title={<span id="how-title">From sign-up to your first published result</span>} description="No consultants, no long implementation. A guided onboarding wizard gets your school ready step by step." />
        <ol className="relative mt-14 grid gap-8 md:grid-cols-4">
          <div className="absolute left-0 right-0 top-7 hidden h-0.5 bg-gradient-to-r from-[hsl(var(--brand)/0.1)] via-[hsl(var(--brand)/0.5)] to-[hsl(var(--brand)/0.1)] md:block" aria-hidden />
          {STEPS.map((s, i) => (
            <Reveal key={s.n} delay={i * 0.08} className="relative">
              <li className="flex flex-col items-center text-center md:items-start md:text-left">
                <span className="relative z-10 flex h-14 w-14 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,hsl(var(--brand)),hsl(var(--brand-2)))] text-base font-extrabold text-white shadow-glow">
                  {s.n}
                </span>
                <h3 className="mt-5 text-lg font-bold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
              </li>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* -------------------------- 7. Multi-tenant / security -------------------------- */

export function MultiTenant() {
  return (
    <section id="security" className="py-20 sm:py-28" aria-labelledby="security-title">
      <div className="sv-container grid items-center gap-12 lg:grid-cols-2">
        <Reveal>
          <SectionHeading
            center={false}
            eyebrow="Multi-tenant & secure"
            title={<span id="security-title">Your own branded space, completely isolated from every other school</span>}
            description="Each school gets a unique address, its own colours, its own data. Our data-access layer stamps every read and write with your school ID so one tenant can never see another's records."
          />
          <ul className="mt-8 grid gap-4 sm:grid-cols-2">
            {[
              { icon: Lock, t: "Tenant-scoped data layer", d: "Every query is filtered by school ID, enforced in code and covered by automated isolation tests." },
              { icon: Globe, t: "Subdomain or custom domain", d: "sunrise.schoolsverse.app on day one, or connect your own domain like sunrise.edu.ng." },
              { icon: UserCheck, t: "10 roles, one matrix", d: "Admins, principals, bursars, registrars, teachers, parents and students each get precise permissions." },
              { icon: ShieldCheck, t: "Hardened authentication", d: "PBKDF2 password hashing, HttpOnly sessions, login lockout, email verification and optional 2FA." },
            ].map((x) => (
              <li key={x.t} className="rounded-2xl border bg-card p-4">
                <x.icon className="h-5 w-5 text-[hsl(var(--brand))]" />
                <p className="mt-2 text-sm font-bold">{x.t}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{x.d}</p>
              </li>
            ))}
          </ul>
        </Reveal>

        <Reveal delay={0.1}>
          <div className="relative">
            <div className="absolute -inset-4 -z-10 rounded-[2.5rem] bg-[linear-gradient(135deg,hsl(var(--brand)/0.3),hsl(var(--tenant-accent)/0.3))] blur-2xl" aria-hidden />
            <div className="overflow-hidden rounded-3xl border bg-card shadow-lift">
              <div className="flex items-center gap-2 border-b bg-muted/50 px-4 py-3">
                <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-lightgreen-300" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                <span className="ml-2 flex-1 truncate rounded-lg bg-background px-3 py-1 text-xs text-muted-foreground">ðŸ”’ sunrise.schoolsverse.app</span>
              </div>
              <div className="grid gap-3 p-4 sm:grid-cols-2">
                {[
                  { name: "Sunrise Academy", slug: "sunrise", color: "#0f766e", students: 412, brand: "Teal" },
                  { name: "Greenfield College", slug: "greenfield", color: "#7c3aed", students: 688, brand: "Violet" },
                  { name: "Little Stars Montessori", slug: "littlestars", color: "#db2777", students: 96, brand: "Pink" },
                  { name: "Crescent Model School", slug: "crescent", color: "#0369a1", students: 254, brand: "Blue" },
                ].map((s) => (
                  <div key={s.slug} className="rounded-2xl border p-4" style={{ borderColor: `${s.color}44`, background: `linear-gradient(135deg, ${s.color}14, transparent)` }}>
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg text-xs font-extrabold text-white" style={{ background: s.color }}>
                        {s.name.slice(0, 1)}
                      </span>
                      <div>
                        <p className="text-sm font-bold leading-tight">{s.name}</p>
                        <p className="text-[11px] text-muted-foreground">{s.slug}.schoolsverse.app</p>
                      </div>
                    </div>
                    <p className="mt-3 text-xs text-muted-foreground">{s.students} students Â· {s.brand} brand</p>
                    <div className="mt-2 flex gap-1" aria-hidden>
                      <span className="h-1.5 flex-1 rounded-full" style={{ background: s.color }} />
                      <span className="h-1.5 w-1/3 rounded-full" style={{ background: `${s.color}66` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* --------------------------- 8. Nigeria-ready --------------------------- */

const READY = [
  { icon: Landmark, title: "WAEC, NECO & NERDC aligned", text: "WAEC A1â€“F9 grades for senior secondary, Aâ€“F for primary, developmental ratings for early years." },
  { icon: CreditCard, title: "Naira & local payments", text: "Fees in â‚¦ with Paystack and Flutterwave, bank transfer proof uploads, and bank-ready receipts." },
  { icon: MessageSquare, title: "SMS that actually arrives", text: "Termii and Africa's Talking for absence alerts, fee reminders and result notices." },
  { icon: Timer, title: "Built for low bandwidth", text: "Fast pages, lazy images and an offline-ready PWA â€” reliable even on patchy mobile data." },
  { icon: FileText, title: "Termly & session-based", text: "Sessions with three terms (or two semesters), continuous assessment and cumulative results." },
  { icon: Trophy, title: "Real African schools", text: "Designed around how Nigerian and African schools run â€” from creche to WAEC candidates." },
];

export function NigeriaReady() {
  return (
    <section id="nigeria" className="relative overflow-hidden border-y bg-muted/30 py-20 sm:py-28" aria-labelledby="nigeria-title">
      <div className="sv-container">
        <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.2fr]">
          <Reveal>
            <SectionHeading center={false} eyebrow="Made for Nigeria & Africa" title={<span id="nigeria-title">Local by heart. World-class by design.</span>} description="Every default â€” from grading bands to payment providers â€” was chosen for African schools, not adapted from somewhere else." />
            <Button asChild variant="gradient" size="lg" className="mt-8">
              <Link href="/s/demo">
                Explore a real demo school <ArrowRight />
              </Link>
            </Button>
          </Reveal>
          <div className="grid gap-4 sm:grid-cols-2">
            {READY.map((r, i) => (
              <Reveal key={r.title} delay={i * 0.05}>
                <div className="h-full rounded-2xl border bg-card p-5 shadow-soft">
                  <r.icon className="h-6 w-6 text-[hsl(var(--brand))]" />
                  <p className="mt-3 font-bold">{r.title}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{r.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------- 9. Pricing ------------------------------- */

export interface PricingPlan {
  code: string;
  name: string;
  description: string;
  priceMonthly: number;
  priceAnnual: number;
  maxStudents: number;
  features: string[];
}

export function Pricing({ plans }: { plans: PricingPlan[] }) {
  const [annual, setAnnual] = React.useState(false);
  return (
    <section id="pricing" className="py-20 sm:py-28" aria-labelledby="pricing-title">
      <div className="sv-container">
        <SectionHeading eyebrow="Simple pricing" title={<span id="pricing-title">Plans that grow with your school</span>} description="Start with a 14-day free trial. No card required. Switch or cancel anytime." />
        <div className="mt-8 flex items-center justify-center gap-3">
          <span className={!annual ? "text-sm font-semibold" : "text-sm text-muted-foreground"}>Monthly</span>
          <button
            type="button"
            role="switch"
            aria-checked={annual}
            aria-label="Toggle annual billing"
            onClick={() => setAnnual((a) => !a)}
            className={`relative h-7 w-13 rounded-full transition-colors ${annual ? "bg-[hsl(var(--brand))]" : "bg-muted"}`}
            style={{ width: 52 }}
          >
            <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-transform ${annual ? "translate-x-[26px]" : "translate-x-1"}`} />
          </button>
          <span className={annual ? "text-sm font-semibold" : "text-sm text-muted-foreground"}>
            Annual <span className="ml-1 rounded-full bg-success/10 px-2 py-0.5 text-xs font-bold text-success">2 months free</span>
          </span>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-4">
          {plans.map((p, i) => {
            const featured = p.code === "pro";
            const price = annual ? p.priceAnnual : p.priceMonthly;
            return (
              <Reveal key={p.code} delay={i * 0.06} className="h-full">
                <article className={`relative flex h-full flex-col rounded-3xl border p-6 transition-all ${featured ? "border-transparent bg-[linear-gradient(160deg,#1e1b4b,#312e81_55%,#0f766e)] text-white shadow-lift lg:-translate-y-3" : "bg-card shadow-soft"}`}>
                  {featured ? (
                    <span className="absolute right-5 top-5 inline-flex items-center gap-1 rounded-full bg-[hsl(var(--tenant-accent))] px-2.5 py-1 text-[11px] font-extrabold text-slate-950">
                      <Star className="h-3 w-3" /> Most popular
                    </span>
                  ) : null}
                  <h3 className="text-lg font-extrabold">{p.name}</h3>
                  <p className={`mt-1 text-sm ${featured ? "text-white/70" : "text-muted-foreground"}`}>{p.description}</p>
                  <div className="mt-6 flex items-baseline gap-1">
                    <span className="text-4xl font-extrabold tracking-tight">{price === 0 ? "Free" : formatMoney(price)}</span>
                    {price > 0 ? <span className={`text-sm ${featured ? "text-white/70" : "text-muted-foreground"}`}>/{annual ? "year" : "month"}</span> : null}
                  </div>
                  <p className={`mt-1 text-xs font-medium ${featured ? "text-white/70" : "text-muted-foreground"}`}>
                    {p.maxStudents >= 100000 ? "Up to 500+ students" : `Up to ${p.maxStudents.toLocaleString()} students`}
                  </p>
                  <ul className="mt-6 flex-1 space-y-2.5">
                    {p.features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-sm">
                        <Check className={`mt-0.5 h-4 w-4 shrink-0 ${featured ? "text-emerald-300" : "text-[hsl(var(--brand))]"}`} />
                        <span className={featured ? "text-white/90" : "text-foreground/90"}>{f}</span>
                      </li>
                    ))}
                  </ul>
                  <Button asChild variant={featured ? "gradient" : "outline"} size="lg" className={`mt-7 w-full ${featured ? "" : ""}`}>
                    <Link href={p.code === "trial" ? "/signup" : `/signup?plan=${p.code}&billing=${annual ? "annual" : "monthly"}`}>
                      {p.code === "trial" ? "Start free trial" : `Choose ${p.name}`} <ArrowRight />
                    </Link>
                  </Button>
                </article>
              </Reveal>
            );
          })}
        </div>
        <p className="mt-6 text-center text-xs text-muted-foreground">Prices in Nigerian Naira (â‚¦). Paystack or Flutterwave checkout. Custom plans available for school groups.</p>
      </div>
    </section>
  );
}

/* ----------------------------- 10. Testimonials ----------------------------- */

const TESTIMONIALS = [
  { quote: "Before Schoolsverse, results took three weeks of collating Excel sheets. Now teachers enter scores on their phones and parents see published report cards the same week.", name: "Mrs. Adaeze Nwankwo", role: "Principal, Greenfield College, Enugu", initials: "AN", tone: "from-indigo-500 to-violet-500" },
  { quote: "Fee reconciliation used to take me days. Now every payment â€” online or at the bank â€” matches an invoice automatically and the receipt is instant. Our collection rate rose by 23%.", name: "Mr. Tunde Bakare", role: "Bursar, Sunrise Academy, Lagos", initials: "TB", tone: "from-emerald-500 to-teal-500" },
  { quote: "I no longer queue at the school gate or miss a message. I pay fees, check my son's attendance and chat with his teacher from my phone.", name: "Hauwa Suleiman", role: "Parent, Jos", initials: "HS", tone: "from-amber-500 to-orange-500" },
  { quote: "Marking attendance used to waste 10 minutes of my first lesson. With one-tap registers I get it done in under a minute.et it done in seconds and parents are notified of absences automatically.", name: "Mr. Chinedu Okeke", role: "Form Teacher, SS 2, Aba", initials: "CO", tone: "from-rose-500 to-pink-500" },
  { quote: "Setting up our own domain and colours took one afternoon. Our admissions enquiries have decreased by half through automated responses.ubled because parents can apply and pay from the website.", name: "Dr. Fatima Bello", role: "Proprietor, Little Stars Montessori, Abuja", initials: "FB", tone: "from-sky-500 to-blue-600" },
  { quote: "The CBT module made our mock exams so much easier. Results are scored automatically and stored instantly.udents can review their performance instantly.", name: "Mr. Samuel Okoro", role: "Head of Science, Ibadan", initials: "SO", tone: "from-violet-500 to-purple-600" },
];

export function Testimonials() {
  return (
    <section id="testimonials" className="border-y bg-muted/30 py-20 sm:py-28" aria-labelledby="testimonials-title">
      <div className="sv-container">
        <SectionHeading eyebrow="Loved by schools" title={<span id="testimonials-title">Trusted by administrators, teachers and parents</span>} description="School leaders across Nigeria run their daily operations on Schoolsverse." />
        <div className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {TESTIMONIALS.map((t, i) => (
            <Reveal key={t.name} delay={(i % 3) * 0.07} className="h-full">
              <figure className="relative flex h-full flex-col rounded-3xl border bg-card p-6 shadow-soft">
                <Quote className="h-8 w-8 text-[hsl(var(--brand)/0.25)]" />
                <div className="mt-3 flex gap-0.5" aria-label="5 out of 5 stars">
                  {Array.from({ length: 5 }).map((_, j) => (
                    <Star key={j} className="h-4 w-4 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <blockquote className="mt-4 flex-1 text-sm leading-relaxed text-foreground/90">â€œ{t.quote}â€</blockquote>
                <figcaption className="mt-6 flex items-center gap-3">
                  <span className={`flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br ${t.tone} text-sm font-extrabold text-white`}>{t.initials}</span>
                  <div>
                    <p className="text-sm font-bold">{t.name}</p>
                    <p className="text-xs text-muted-foreground">{t.role}</p>
                  </div>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* --------------------------------- 11. FAQ --------------------------------- */

const FAQS = [
  { q: "Can I try Schoolsverse before paying?", a: "Yes. Every new school starts with a 14-day free trial on the Free Trial plan â€” no card required. You can upgrade to Basic, Pro or Enterprise at any time from your billing settings." },
  { q: "How does my school get its own website and address?", a: "When you sign up you choose a unique school address such as sunrise.schoolsverse.app. You immediately get a branded public website you can edit from the admin CMS, and paid plans can connect a custom domain like sunrise.edu.ng." },
  { q: "Is my school's data separated from other schools?", a: "Completely. Schoolsverse is built as a multi-tenant platform: every record is tied to your school ID and our data-access layer automatically scopes every read and write. Automated tests verify that one school can never access another school's data." },
  { q: "Which grading systems are supported?", a: "Early years (Creche, Kindergarten, Nursery) use developmental rating scales and teacher remarks. Primary uses CA + exam with Aâ€“F grades. Junior and Senior Secondary use CA + exam with WAEC-style A1â€“F9 grades and stream-aware subjects for Science, Arts and Commercial." },
  { q: "How do parents pay school fees?", a: "Parents can pay online through Paystack or Flutterwave from the parent portal, with instant receipts. Bursars can also record cash and bank transfers, upload proof of payment and reconcile invoices automatically." },
  { q: "Does it work on phones?", a: "Yes. Schoolsverse is a responsive, installable Progressive Web App (PWA) optimised for mobile devices. Teachers can mark attendance, enter scores and check timetables comfortably on any smartphone." },
  { q: "Can we import our existing student data?", a: "Yes. You can add students one by one or import them in bulk from a CSV file, and export any dataset back to CSV at any time." },
  { q: "What about report cards and result checking?", a: "Report cards are generated automatically from entered scores with your school's branding and can be downloaded as PDFs by parents and students. Administrators can also generate scratch-card PINs so results can be checked on the public result-checker page." },
];

export function FAQ() {
  const [open, setOpen] = React.useState<number | null>(0);
  return (
    <section id="faq" className="py-20 sm:py-28" aria-labelledby="faq-title">
      <div className="sv-container max-w-3xl">
        <SectionHeading eyebrow="Questions & answers" title={<span id="faq-title">Frequently asked questions</span>} description="Everything you need to know before bringing your school online." />
        <div className="mt-10 divide-y rounded-3xl border bg-card shadow-soft">
          {FAQS.map((f, i) => {
            const isOpen = open === i;
            return (
              <div key={f.q}>
                <h3>
                  <button
                    type="button"
                    onClick={() => setOpen(isOpen ? null : i)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 px-5 py-5 text-left text-sm font-bold transition-colors hover:bg-muted/40 sm:px-7 sm:text-base"
                  >
                    {f.q}
                    <ChevronDown className={`h-5 w-5 shrink-0 text-muted-foreground transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                </h3>
                <AnimatePresence initial={false}>
                  {isOpen ? (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25 }} className="overflow-hidden">
                      <p className="px-5 pb-5 text-sm leading-relaxed text-muted-foreground sm:px-7 sm:pb-6">{f.a}</p>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* --------------------------------- 12. CTA --------------------------------- */

export function FinalCTA() {
  return (
    <section className="pb-20 pt-4 sm:pb-28" aria-labelledby="cta-title">
      <div className="sv-container">
        <div className="relative overflow-hidden rounded-[2.5rem] border bg-milk px-6 py-14 text-center text-white shadow-lift sm:px-12 sm:py-20">
          <div className="pointer-events-none absolute inset-0 sv-grid-bg opacity-20" aria-hidden />
          <div className="pointer-events-none absolute -left-16 -top-16 h-64 w-64 rounded-full bg-lightgreen-300/20 blur-sm" aria-hidden />
          <div className="pointer-events-none absolute -bottom-20 -right-10 h-72 w-72 rounded-full bg-lightgreen-300/20 blur-sm" aria-hidden />
          <div className="relative mx-auto max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider backdrop-blur">
              <Zap className="h-3.5 w-3.5 text-amber-300" /> Start your school today
            </span>
            <h2 id="cta-title" className="mt-5 text-balance text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
              Ready to bring your school into a new universe?
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-pretty text-base text-white/80 sm:text-lg">
              Join schools across Nigeria running admissions, attendance, results, fees and communication on {BRAND.name}. Free for 14 days.
            </p>
            <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
              <Button asChild size="lg" className="h-13 bg-white px-7 text-base text-indigo-950 hover:bg-white/90">
                <Link href="/signup">
                  Create your school free <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-13 border-white/40 bg-transparent px-6 text-base text-white hover:bg-white/10">
                <Link href="/s/demo">Explore the demo school</Link>
              </Button>
            </div>
            <p className="mt-5 text-xs text-white/70">14-day free trial Â· No credit card Â· Free data migration help</p>
          </div>
        </div>
      </div>
    </section>
  );
}

/* --------------------------------- Footer --------------------------------- */

const FOOTER_LINKS: { title: string; links: { label: string; href: string }[] }[] = [
  { title: "Product", links: [{ label: "Features", href: "/#features" }, { label: "Levels", href: "/#levels" }, { label: "Portals", href: "/#portals" }, { label: "Pricing", href: "/#pricing" }, { label: "FAQ", href: "/#faq" }] },
  { title: "For schools", links: [{ label: "Create a school", href: "/signup" }, { label: "Login", href: "/login" }, { label: "Demo school", href: "/s/demo" }, { label: "Demo admissions", href: "/s/demo/admissions" }, { label: "Check a result", href: "/s/demo/check-result" }] },
  { title: "Portals", links: [{ label: "Admin portal", href: "/s/demo/admin" }, { label: "Teacher portal", href: "/s/demo/teacher" }, { label: "Student portal", href: "/s/demo/student" }, { label: "Parent portal", href: "/s/demo/parent" }] },
  { title: "Legal", links: [{ label: "Privacy policy", href: "/privacy" }, { label: "Terms of service", href: "/terms" }, { label: "Cookie policy", href: "/cookies" }, { label: "Contact", href: "/s/demo/contact" }] },
];

export function Footer() {
  return (
    <footer className="border-t bg-card/60">
      <div className="sv-container py-14">
        <div className="grid gap-10 lg:grid-cols-[1.4fr_3fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted-foreground">
              {BRAND.name} is the all-in-one school management platform for Nigerian and African K-12 schools â€” from creche to senior secondary.
            </p>
            <div className="mt-5 space-y-1.5 text-sm text-muted-foreground">
              <p className="flex items-center gap-2"><Mail className="h-4 w-4" /> hello@{BRAND.domain}</p>
              <p className="flex items-center gap-2"><MapPin className="h-4 w-4" /> Lagos, Nigeria</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            {FOOTER_LINKS.map((col) => (
              <div key={col.title}>
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{col.title}</p>
                <ul className="mt-3 space-y-2">
                  {col.links.map((l) => (
                    <li key={l.href + l.label}>
                      <Link href={l.href} className="text-sm text-foreground/80 transition-colors hover:text-[hsl(var(--brand))]">
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t pt-6 text-xs text-muted-foreground sm:flex-row">
          <p>Â© {new Date().getFullYear()} {BRAND.legalName}. All rights reserved.</p>
          <p className="flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5" /> Built for Nigerian and African K-12 schools &amp; African schools Â· Data isolated per school</p>
        </div>
      </div>
    </footer>
  );
}

export { LEVEL_KEYS };


