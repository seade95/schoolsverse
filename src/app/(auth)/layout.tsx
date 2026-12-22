import Link from "next/link";
import { ArrowLeft, BadgeCheck, CreditCard, Quote, ShieldCheck, Sparkles } from "lucide-react";
import { Logo } from "@/components/logo";
import { BRAND } from "@/config/brand";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh bg-milk lg:grid-cols-[1.05fr_1fr]">
      {/* Form panel */}
      <main id="main" className="flex flex-col bg-milk">
        <header className="flex items-center justify-between px-5 py-4 sm:px-8">
          <Link href="/" className="inline-flex items-center gap-1.5 rounded-control px-3 py-2 text-sm font-medium text-ink-muted no-underline hover:bg-lightgreen-50 hover:text-ink hover:no-underline">
            <ArrowLeft className="h-4 w-4" /> Back to home
          </Link>
          <div className="lg:hidden">
            <Logo />
          </div>
        </header>
        <div className="flex flex-1 items-center justify-center px-5 py-8 sm:px-8">
          <div className="w-full max-w-md rounded-media border border-border bg-white p-6 shadow-soft sm:p-8">{children}</div>
        </div>
        <footer className="px-5 py-5 text-center text-xs text-ink-muted sm:px-8">
          © {new Date().getFullYear()} {BRAND.legalName} ·{" "}
          <Link href="/privacy" className="underline-offset-4 hover:underline">Privacy</Link> ·{" "}
          <Link href="/terms" className="underline-offset-4 hover:underline">Terms</Link> ·{" "}
          <Link href="/cookies" className="underline-offset-4 hover:underline">Cookies</Link>
        </footer>
      </main>

      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden bg-green-900 p-10 text-white lg:flex lg:flex-col">
        <div className="pointer-events-none absolute inset-0 sv-grid-bg opacity-10" aria-hidden />
        <div className="relative">
          <Logo href="/" className="text-white [&>span:last-child>span]:text-lightgreen-300" />
        </div>

        <div className="relative my-auto grid gap-8">
          <div className="relative overflow-hidden rounded-media border border-lightgreen-300/20">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/hero-classroom.jpg" alt="Students learning together in a bright classroom" className="h-56 w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-green-900/80 via-green-900/20 to-lightgreen-300/20" aria-hidden />
            <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-chip bg-white/90 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-green-900 backdrop-blur">
              <Sparkles className="h-3.5 w-3.5 text-primary" /> {BRAND.tagline}
            </span>
          </div>

          <div className="max-w-lg">
            <h1 className="text-balance text-4xl font-extrabold leading-[1.1] tracking-tight text-white xl:text-5xl">
              Run your entire school in one beautiful universe.
            </h1>
            <p className="mt-5 text-pretty text-base leading-relaxed text-lightgreen-100/80">
              Admissions, attendance, results, report cards, fees, CBT, messaging and a branded website — built for Nigerian and African schools from creche to SS 3.
            </p>
            <ul className="mt-7 space-y-3.5 text-sm text-lightgreen-100/90">
              {[
                { icon: BadgeCheck, text: "Free 14-day trial — no card required" },
                { icon: ShieldCheck, text: "Your school's data is isolated and secure" },
                { icon: CreditCard, text: "Collect fees with Paystack & Flutterwave" },
              ].map((x) => (
                <li key={x.text} className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-control bg-lightgreen-300/15 text-lightgreen-300">
                    <x.icon className="h-4 w-4" />
                  </span>
                  {x.text}
                </li>
              ))}
            </ul>
          </div>

          <figure className="rounded-card border border-lightgreen-300/20 bg-white/10 p-4 text-sm backdrop-blur">
            <Quote className="h-5 w-5 text-lightgreen-300" />
            <blockquote className="mt-2 text-lightgreen-100/90">
              “Results used to take three weeks. Now parents see published report cards the same week.”
            </blockquote>
            <figcaption className="mt-2 text-xs font-semibold text-lightgreen-300">Mrs. Adaeze Nwankwo · Principal, Greenfield College</figcaption>
          </figure>
        </div>

        <div className="relative flex items-center justify-between rounded-card border border-lightgreen-300/20 bg-white/10 px-4 py-3 text-sm backdrop-blur">
          <div>
            <p className="font-semibold text-white">Exploring first?</p>
            <p className="mt-0.5 text-xs text-lightgreen-100/70">Visit our fully seeded demo school, Sunrise Academy.</p>
          </div>
          <Link href="/s/demo" className="inline-flex shrink-0 items-center gap-1 font-semibold text-lightgreen-300 no-underline hover:text-white hover:underline">
            Open demo →
          </Link>
        </div>
      </aside>
    </div>
  );
}
