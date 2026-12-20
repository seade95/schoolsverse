"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion, useInView, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { ArrowRight, BadgeCheck, CalendarCheck, CreditCard, PlayCircle, ShieldCheck, Sparkles, TrendingUp, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Img } from "@/components/img";
import { BRAND } from "@/config/brand";

const ROTATING = ["report cards", "school fees", "attendance", "admissions", "CBT exams", "parent messages"];

function useCountUp(target: number, active: boolean, duration = 1400) {
  const [value, setValue] = React.useState(0);
  React.useEffect(() => {
    if (!active) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(Math.round(target * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, target, duration]);
  return value;
}

function Stat({ value, suffix, label, active }: { value: number; suffix?: string; label: string; active: boolean }) {
  const n = useCountUp(value, active);
  return (
    <div>
      <p className="text-2xl font-bold tracking-tight sm:text-3xl">
        {n.toLocaleString()}
        {suffix ? <span className="text-[hsl(var(--brand))]">{suffix}</span> : null}
      </p>
      <p className="mt-0.5 text-xs font-medium text-muted-foreground sm:text-sm">{label}</p>
    </div>
  );
}

export function Hero() {
  const reduce = useReducedMotion();
  const [wordIdx, setWordIdx] = React.useState(0);
  const statsRef = React.useRef<HTMLDivElement>(null);
  const statsInView = useInView(statsRef, { once: true, margin: "-60px" });
  const heroRef = React.useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ["start start", "end start"] });
  const yImg = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -60]);
  const yCardA = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -120]);
  const yCardB = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : 80]);

  React.useEffect(() => {
    if (reduce) return;
    const id = setInterval(() => setWordIdx((i) => (i + 1) % ROTATING.length), 2300);
    return () => clearInterval(id);
  }, [reduce]);

  return (
    <section ref={heroRef} className="sv-mesh relative isolate overflow-hidden pb-16 pt-28 sm:pt-36 lg:pb-24 lg:pt-40" aria-labelledby="hero-heading">
      {/* decorative layers */}
      <div className="pointer-events-none absolute inset-0 -z-10 sv-grid-bg opacity-60" aria-hidden />
      {!reduce ? (
        <>
          <motion.div
            className="pointer-events-none absolute -left-24 top-24 -z-10 h-72 w-72 rounded-full bg-[hsl(var(--brand)/0.35)] blur-3xl"
            animate={{ x: [0, 40, 0], y: [0, 30, 0], scale: [1, 1.12, 1] }}
            transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
            aria-hidden
          />
          <motion.div
            className="pointer-events-none absolute -right-20 top-40 -z-10 h-80 w-80 rounded-full bg-[hsl(var(--tenant-accent)/0.3)] blur-3xl"
            animate={{ x: [0, -30, 0], y: [0, 40, 0], scale: [1, 1.08, 1] }}
            transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
            aria-hidden
          />
        </>
      ) : null}

      <div className="sv-container grid items-center gap-14 lg:grid-cols-[1.05fr_1fr] lg:gap-10">
        {/* Copy */}
        <div className="relative z-10 text-center lg:text-left">
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2 rounded-full border border-[hsl(var(--brand)/0.25)] bg-background/70 px-3.5 py-1.5 text-xs font-semibold text-foreground shadow-sm backdrop-blur"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-pulse-ring rounded-full bg-[hsl(var(--brand))]" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[hsl(var(--brand))]" />
            </span>
            Built for Nigerian &amp; African schools
            <span className="hidden text-muted-foreground sm:inline">· Creche to SS 3</span>
          </motion.div>

          <motion.h1
            id="hero-heading"
            initial={reduce ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.05 }}
            className="mt-6 text-balance text-4xl font-extrabold leading-[1.06] tracking-tight sm:text-5xl lg:text-[3.55rem] xl:text-6xl"
          >
            Run your entire school in one <span className="sv-gradient-text">beautiful universe</span>
            <span className="mt-3 block text-2xl font-bold text-foreground/90 sm:text-3xl lg:text-[2.35rem]">
              From attendance to{" "}
              <span className="relative inline-flex min-w-[9ch] justify-center align-bottom lg:justify-start">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={ROTATING[wordIdx]}
                    initial={reduce ? false : { opacity: 0, y: 14, filter: "blur(4px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    exit={reduce ? undefined : { opacity: 0, y: -14, filter: "blur(4px)" }}
                    transition={{ duration: 0.28 }}
                    className="sv-gradient-text whitespace-nowrap"
                  >
                    {ROTATING[wordIdx]}
                  </motion.span>
                </AnimatePresence>
              </span>
            </span>
          </motion.h1>

          <motion.p
            initial={reduce ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.12 }}
            className="mx-auto mt-6 max-w-xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg lg:mx-0"
          >
            {BRAND.name} gives every school a branded website, four connected portals and every tool you need —
            admissions, attendance, results, branded report cards, fees with Paystack &amp; Flutterwave, CBT and parent
            messaging. No spreadsheets. No queues.
          </motion.p>

          <motion.div
            initial={reduce ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.18 }}
            className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center lg:justify-start"
          >
            <Button asChild size="lg" variant="gradient" className="h-13 px-7 text-base">
              <Link href="/signup">
                Create your school <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="bg-background/80 px-6 text-base backdrop-blur">
              <Link href={`/s/${BRAND.demoSlug}`}>
                <PlayCircle /> See a live demo school
              </Link>
            </Button>
          </motion.div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-medium text-muted-foreground lg:justify-start">
            <span className="inline-flex items-center gap-1.5"><BadgeCheck className="h-4 w-4 text-success" /> Free 14-day trial</span>
            <span className="inline-flex items-center gap-1.5"><CreditCard className="h-4 w-4 text-success" /> No card required</span>
            <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-success" /> Your own isolated data</span>
          </div>

          <div ref={statsRef} className="mx-auto mt-10 grid max-w-lg grid-cols-2 gap-6 rounded-2xl border bg-background/70 p-5 text-left shadow-soft backdrop-blur sm:grid-cols-4 sm:gap-4 lg:mx-0">
            <Stat value={12} suffix="+" label="Connected modules" active={statsInView} />
            <Stat value={6} label="Education levels" active={statsInView} />
            <Stat value={4} label="Role-based portals" active={statsInView} />
            <Stat value={100} suffix="%" label="Tenant isolation" active={statsInView} />
          </div>
        </div>

        {/* Visual */}
        <div className="relative z-0 mx-auto w-full max-w-[560px] lg:max-w-none">
          <motion.div style={{ y: yImg }} className="relative">
            <div className="absolute -inset-4 -z-10 rounded-[2.5rem] bg-[linear-gradient(135deg,hsl(var(--brand)/0.35),hsl(var(--brand-2)/0.25),hsl(var(--tenant-accent)/0.3))] blur-2xl" aria-hidden />
            <div className="relative overflow-hidden rounded-[2rem] border border-white/50 bg-white/60 p-2 shadow-lift backdrop-blur-xl dark:border-white/10 dark:bg-white/5">
              <div className="mb-2 flex items-center gap-1.5 px-2 pt-1">
                <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                <span className="ml-2 flex-1 truncate rounded-md bg-background/70 px-2 py-0.5 text-[10px] text-muted-foreground">sunrise.schoolsverse.app — parent &amp; admin portal</span>
              </div>
              <Img
                src="/images/hero-classroom.jpg"
                smSrc="/images/hero-classroom-sm.jpg"
                alt="Students learning together in a bright classroom"
                width={1200}
                height={800}
                priority
                sizes="(max-width: 1024px) 92vw, 560px"
                wrapperClassName="rounded-[1.5rem]"
              />
            </div>

            {/* Floating card: results */}
            <motion.div
              style={{ y: yCardA }}
              className="absolute -left-3 top-8 w-[190px] rounded-2xl border bg-card/95 p-3.5 shadow-lift backdrop-blur sm:-left-8 sm:w-[220px]"
            >
              <motion.div animate={reduce ? undefined : { y: [0, -8, 0] }} transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}>
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">First Term Results</p>
                  <TrendingUp className="h-4 w-4 text-success" />
                </div>
                <p className="mt-1.5 text-sm font-bold">Tobi Adeyemi</p>
                <div className="mt-2 flex items-end justify-between">
                  <div>
                    <p className="text-2xl font-extrabold leading-none text-[hsl(var(--brand))]">84.2%</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">2nd of 24 · Grade A</p>
                  </div>
                  <div className="flex h-10 items-end gap-1" aria-hidden>
                    {[55, 70, 48, 82, 92, 76].map((h, i) => (
                      <span key={i} className="w-2 rounded-t bg-[linear-gradient(180deg,hsl(var(--brand)),hsl(var(--brand-2)))]" style={{ height: `${h}%`, opacity: 0.55 + i * 0.07 }} />
                    ))}
                  </div>
                </div>
              </motion.div>
            </motion.div>

            {/* Floating card: payment */}
            <motion.div
              style={{ y: yCardB }}
              className="absolute -right-2 bottom-16 w-[196px] rounded-2xl border bg-card/95 p-3.5 shadow-lift backdrop-blur sm:-right-6 sm:w-[224px]"
            >
              <motion.div animate={reduce ? undefined : { y: [0, 9, 0] }} transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}>
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-success/15 text-success">
                    <CreditCard className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold">₦155,000 received</p>
                    <p className="text-[10px] text-muted-foreground">Paystack · Receipt #RCPT-2041</p>
                  </div>
                </div>
                <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-muted">
                  <span className="block h-full w-[100%] rounded-full bg-success" />
                </div>
                <p className="mt-1.5 text-[10px] font-medium text-success">Invoice fully paid · Parent notified</p>
              </motion.div>
            </motion.div>

            {/* Floating chip: attendance */}
            <motion.div
              style={{ y: yCardA }}
              className="absolute -bottom-4 left-4 flex items-center gap-2 rounded-xl border bg-card/95 px-3 py-2 shadow-lift backdrop-blur sm:left-8"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[hsl(var(--brand)/0.12)] text-[hsl(var(--brand))]">
                <CalendarCheck className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[11px] font-bold leading-tight">Attendance marked</p>
                <p className="text-[10px] text-muted-foreground">38 present · 2 absent · alerts sent</p>
              </div>
            </motion.div>

            {/* Floating chip: parents */}
            <motion.div
              style={{ y: yCardB }}
              className="absolute -top-3 right-6 hidden items-center gap-1.5 rounded-full border bg-card/95 px-3 py-1.5 text-[11px] font-semibold shadow-lift backdrop-blur sm:flex"
            >
              <Users className="h-3.5 w-3.5 text-[hsl(var(--brand))]" /> 40 students · 10 families live
              <Sparkles className="h-3.5 w-3.5 text-[hsl(var(--tenant-accent))]" />
            </motion.div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
