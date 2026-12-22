import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, CheckCircle2, GraduationCap, Info, Lock, ShieldCheck, Users } from "lucide-react";
import { requireTenant } from "@/lib/tenant";
import { resolvePortal } from "@/lib/rbac";
import { LoginForm, DemoAccounts, type DemoAccount } from "@/components/auth/login-form";
import { SchoolCrest } from "@/components/tenant/public-chrome";

export const metadata: Metadata = { title: "Portal login" };
export const dynamic = "force-dynamic";

const DEMO_ACCOUNTS: DemoAccount[] = [
  { role: "school_admin", label: "School Admin", email: "admin@sunrise.edu.ng", password: "Admin#2026" },
  { role: "principal", label: "Principal", email: "principal@sunrise.edu.ng", password: "Principal#2026" },
  { role: "vice_principal", label: "Vice Principal", email: "vp@sunrise.edu.ng", password: "Vice#2026" },
  { role: "bursar", label: "Bursar", email: "bursar@sunrise.edu.ng", password: "Bursar#2026" },
  { role: "registrar", label: "Registrar", email: "registrar@sunrise.edu.ng", password: "Registrar#2026" },
  { role: "librarian", label: "Librarian", email: "librarian@sunrise.edu.ng", password: "Librarian#2026" },
  { role: "teacher", label: "Teacher", email: "teacher@sunrise.edu.ng", password: "Teacher#2026" },
  { role: "student", label: "Student", email: "student@sunrise.edu.ng", password: "Student#2026" },
  { role: "parent", label: "Parent", email: "parent@sunrise.edu.ng", password: "Parent#2026" },
];

export default async function TenantLoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ portal?: string; next?: string; error?: string; reset?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await requireTenant(slug);
  const { school } = ctx;
  const base = `/s/${slug}`;

  const portalHome = resolvePortal(ctx.roles, ctx.activeRole);
  if (ctx.user && portalHome && !sp.error) redirect(`${base}/${portalHome}`);

  const portalLabel =
    sp.portal === "student" ? "Student portal" : sp.portal === "teacher" ? "Teacher portal" : sp.portal === "admin" ? "Staff & admin portal" : sp.portal === "parent" ? "Parent portal" : "School portal";

  return (
    <main id="main" className="flex min-h-dvh flex-col bg-milk">
      <header className="sv-container flex h-[4.5rem] items-center justify-between py-4">
        <Link href={base} className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-muted hover:text-ink hover:no-underline">
          <ArrowLeft className="h-4 w-4" /> Back to {school.name}
        </Link>
        <Link href="/" className="text-xs font-semibold text-ink-muted hover:text-ink">
          Powered by Schoolsverse
        </Link>
      </header>

      <div className="sv-container flex flex-1 items-center justify-center py-8">
        <div className="grid w-full max-w-5xl overflow-hidden rounded-media border border-border bg-white shadow-lift lg:grid-cols-[1.05fr_0.95fr]">
          {/* Form side */}
          <div className="order-2 p-6 sm:p-10 lg:order-1">
            <div className="flex items-center gap-2 lg:hidden">
              <SchoolCrest name={school.name} logoUrl={school.logoUrl} className="h-10 w-10" />
              <div>
                <p className="font-display font-extrabold leading-tight text-ink">{school.name}</p>
                <p className="text-xs text-ink-muted">{portalLabel}</p>
              </div>
            </div>
            <p className="hidden text-xs font-bold uppercase tracking-[0.18em] text-[rgb(var(--brand))] lg:block">{portalLabel}</p>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Sign in to your portal</h1>
            <p className="mt-1.5 text-sm text-ink-muted">Use the email address and password provided by your school.</p>

            {sp.reset ? (
              <div role="status" className="mt-5 flex items-start gap-2 rounded-control border border-green-700/30 bg-lightgreen-100 px-3.5 py-3 text-sm text-green-900">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-700" /> Your password was updated. Sign in with your new password.
              </div>
            ) : null}
            {sp.error === "no-access" ? (
              <div role="alert" className="mt-5 flex items-start gap-2 rounded-control border border-warning/40 bg-warning-soft px-3.5 py-3 text-sm text-warning-ink">
                <Info className="mt-0.5 h-4 w-4 shrink-0" /> You are signed in, but your account is not linked to a role at {school.name}. Please contact the school office.
              </div>
            ) : null}

            <div className="mt-6">
              <LoginForm schoolSlug={slug} portal={sp.portal} next={sp.next} />
            </div>

            <p className="mt-5 flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
              <Lock className="h-3.5 w-3.5" /> Forgot your password?{" "}
              <Link href="/forgot-password" className="font-semibold text-[rgb(var(--brand))] hover:underline">
                Reset it here
              </Link>
            </p>

            {slug === "demo" ? <DemoAccounts accounts={DEMO_ACCOUNTS} /> : null}

            <p className="mt-6 border-t border-border pt-5 text-xs text-ink-muted">
              New pupil or parent? Portal accounts are created by the school after admission.{" "}
              <Link href={`${base}/apply`} className="font-semibold text-[rgb(var(--brand))] hover:underline">
                Apply for admission →
              </Link>
            </p>
          </div>

          {/* Brand side */}
          <aside className="relative order-1 hidden flex-col justify-between overflow-hidden bg-green-900 p-9 text-white lg:flex lg:order-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/hero-classroom.jpg" alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover opacity-35" />
            <div className="absolute inset-0 bg-gradient-to-br from-green-900 via-green-900/90 to-green-900/55" aria-hidden />
            <div className="pointer-events-none absolute inset-0 sv-grid-bg opacity-20" aria-hidden />
            <div className="relative">
              <div className="flex items-center gap-3">
                <SchoolCrest name={school.name} logoUrl={school.logoUrl} className="h-12 w-12 border border-white/30 bg-white/15" />
                <div>
                  <p className="font-display text-lg font-extrabold leading-tight text-white">{school.name}</p>
                  <p className="text-xs text-lightgreen-100/85">{school.motto}</p>
                </div>
              </div>
            </div>
            <div className="relative">
              <span className="inline-flex rounded-chip bg-white/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-lightgreen-100 backdrop-blur">{portalLabel}</span>
              <h2 className="mt-4 text-balance font-display text-3xl font-extrabold leading-tight tracking-tight text-white">One login for results, fees, attendance and school updates.</h2>
              <ul className="mt-6 space-y-3 text-sm text-lightgreen-100/90">
                {[
                  { icon: GraduationCap, t: "Students: results, CBT, assignments & timetable" },
                  { icon: Users, t: "Parents: report cards, fees, receipts & messages" },
                  { icon: ShieldCheck, t: "Staff: attendance, results entry, admissions & more" },
                ].map((x) => (
                  <li key={x.t} className="flex items-center gap-2.5">
                    <x.icon className="h-4 w-4 shrink-0 text-lightgreen-300" /> {x.t}
                  </li>
                ))}
              </ul>
            </div>
            <p className="relative text-xs text-lightgreen-100/75">
              {[school.address, school.city, school.state].filter(Boolean).join(", ")}
              {school.phone ? ` · ${school.phone}` : ""}
            </p>
          </aside>
        </div>
      </div>
    </main>
  );
}
