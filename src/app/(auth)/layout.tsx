import Link from "next/link";
import { ArrowLeft, BadgeCheck, CreditCard, ShieldCheck, Sparkles } from "lucide-react";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/providers";
import { BRAND } from "@/config/brand";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden bg-[linear-gradient(150deg,#1e1b4b_0%,#4338ca_48%,#0f766e_100%)] p-10 text-white lg:flex lg:flex-col">
        <div className="pointer-events-none absolute inset-0 sv-grid-bg opacity-20" aria-hidden />
        <div className="pointer-events-none absolute -right-24 top-16 h-80 w-80 rounded-full bg-amber-400/30 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-24 -left-10 h-80 w-80 rounded-full bg-fuchsia-400/30 blur-3xl" aria-hidden />
        <div className="relative">
          <Logo href="/" className="text-white" />
        </div>
        <div className="relative my-auto max-w-lg">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider backdrop-blur">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" /> {BRAND.tagline}
          </span>
          <h1 className="mt-6 text-balance text-4xl font-extrabold leading-[1.1] tracking-tight xl:text-5xl">
            Run your entire school in one beautiful universe.
          </h1>
          <p className="mt-5 text-pretty text-base leading-relaxed text-white/75">
            Admissions, attendance, results, report cards, fees, CBT, messaging and a branded website — built for Nigerian and African schools from creche to SS 3.
          </p>
          <ul className="mt-8 space-y-3.5 text-sm">
            {[
              { icon: BadgeCheck, text: "Free 14-day trial — no card required" },
              { icon: ShieldCheck, text: "Your school's data is isolated and secure" },
              { icon: CreditCard, text: "Collect fees with Paystack & Flutterwave" },
            ].map((x) => (
              <li key={x.text} className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10">
                  <x.icon className="h-4 w-4 text-emerald-300" />
                </span>
                {x.text}
              </li>
            ))}
          </ul>
        </div>
        <div className="relative rounded-2xl border border-white/20 bg-white/10 p-4 text-sm backdrop-blur">
          <p className="font-semibold">Exploring first?</p>
          <p className="mt-0.5 text-white/70">Visit our fully seeded demo school, Sunrise Academy.</p>
          <Link href="/s/demo" className="mt-2 inline-flex items-center gap-1 font-semibold text-amber-300 hover:text-amber-200">
            Open demo school →
          </Link>
        </div>
      </aside>

      {/* Form panel */}
      <main id="main" className="flex flex-col bg-background">
        <header className="flex items-center justify-between px-5 py-4 sm:px-8">
          <Link href="/" className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Back to home
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
          </div>
        </header>
        <div className="flex flex-1 items-center justify-center px-5 py-8 sm:px-8">
          <div className="w-full max-w-md">
            <div className="mb-8 lg:hidden">
              <Logo />
            </div>
            {children}
          </div>
        </div>
        <footer className="px-5 py-5 text-center text-xs text-muted-foreground sm:px-8">
          © {new Date().getFullYear()} {BRAND.legalName} ·{" "}
          <Link href="/privacy" className="underline-offset-4 hover:underline">Privacy</Link> ·{" "}
          <Link href="/terms" className="underline-offset-4 hover:underline">Terms</Link> ·{" "}
          <Link href="/cookies" className="underline-offset-4 hover:underline">Cookies</Link>
        </footer>
      </main>
    </div>
  );
}
