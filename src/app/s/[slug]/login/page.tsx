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
    sp.portal === "student"
      ? "Student portal"
      : sp.portal === "teacher"
      ? "Teacher portal"
      : sp.portal === "admin"
      ? "Staff & admin portal"
      : sp.portal === "bursar"
      ? "Bursar portal"
      : sp.portal === "parent"
      ? "Parent portal"
      : sp.portal === "librarian"
      ? "Library portal"
      : sp.portal === "registrar"
      ? "Registrar portal"
      : "School portal";

  return (
    <main id="main" className="flex min-h-dvh flex-col">
      <header className="sv-container flex h-[4.5rem] items-center justify-between py-4">
        <Link href={base} className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to {school.name}
        </Link>
        <Link href="/" className="text-xs font-semibold text-muted-foreground hover:text-foreground">
          Powered by Schoolsverse
        </Link>
      </header>

      <div className="sv-container flex flex-1 items-center justify-center py-8">
        <div className="grid w-full max-w-5xl overflow-hidden rounded-[2rem] border bg-card shadow-lift lg:grid-cols-[0.9fr_1.1fr]">
          {/* Brand side */}
          <aside className="relative hidden flex-col justify-between overflow-hidden p-9 text-white lg:flex" style={{ background: `linear-gradient(155deg, ${school.primaryColor || "#0f766e"} 0%, ${school.secondaryColor || "#0369a1"} 100%)` }}>
            <div className="pointer-events-none absolute inset-0 sv-grid-bg opacity-15" aria-hidden />
            <div className="pointer-events-none absolute -right-20 top-10 h-56 w-56 rounded-full bg-white/10 blur-3xl" aria-hidden />
            <div className="relative">
              <div className="flex items-center gap-3">
                <SchoolCrest name={school.name} logoUrl={school.logoUrl} className="h-12 w-12 border border-white/30 bg-white/20" />
                <div>
                  <p className="text-lg font-extrabold leading-tight">{school.name}</p>
                  <p className="text-xs text-white/70">{school.motto}</p>
                </div>
              </div>
            </div>
            <div className="relative">
              <span className="inline-flex rounded-full bg-white/20 px-3 py-1 text-xs font-bold uppercase tracking-wider backdrop-blur">{portalLabel}</span>
              <h1 className="mt-4 text-balance text-3xl font-extrabold leading-tight tracking-tight">One login for results, fees, attendance and school updates.</h1>
              <ul className="mt-6 space-y-3 text-sm text-white/85">
                {[
                  { icon: GraduationCap, t: "Students: results, CBT, assignments & timetable" },
                  { icon: Users, t: "Parents: report cards, fees, receipts & messages" },
                  { icon: ShieldCheck, t: "Staff: attendance, results entry, admissions & more" },
                ].map((x) => (
                  <li key={x.t} className="flex items-center gap-2.5">
                    <x.icon className="h-4 w-4 shrink-0 text-white" /> {x.t}
                  </li>
                ))}
              </ul>
            </div>
            <p className="relative text-xs text-white/65">
              {[school.address, school.city, school.state].filter(Boolean).join(", ")}
              {school.phone ? ` · ${school.phone}` : ""}
            </p>
          </aside>

          {/* Form side */}
          <div className="p-6 sm:p-10">
            <div className="flex items-center gap-2 lg:hidden">
              <SchoolCrest name={school.name} logoUrl={school.logoUrl} className="h-10 w-10" />
              <div>
                <p className="font-extrabold leading-tight">{school.name}</p>
                <p className="text-xs text-muted-foreground">{portalLabel}</p>
              </div>
            </div>
            <h2 className="mt-5 text-2xl font-extrabold tracking-tight lg:mt-0">Sign in to your portal</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">Use the email address and password provided by your school.</p>

            {sp.reset ? (
              <div role="status" className="mt-5 flex items-start gap-2 rounded-xl border border-success/30 bg-success/10 px-3.5 py-3 text-sm text-success">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> Your password was updated. Sign in with your new password.
              </div>
            ) : null}
            {sp.error === "no-access" ? (
              <div role="alert" className="mt-5 flex items-start gap-2 rounded-xl border border-warning/30 bg-warning/10 px-3.5 py-3 text-sm text-warning">
                <Info className="mt-0.5 h-4 w-4 shrink-0" /> You are signed in, but your account is not linked to a role at {school.name}. Please contact the school office.
              </div>
            ) : null}

            <div className="mt-6">
              <LoginForm schoolSlug={slug} portal={sp.portal} next={sp.next} />
            </div>

            <p className="mt-5 flex items-center gap-1.5 text-xs text-muted-foreground">
              <Lock className="h-3.5 w-3.5" /> Forgot your password?{" "}
              <Link href="/forgot-password" className="font-semibold text-[rgb(var(--brand))] hover:underline">
                Reset it here
              </Link>
            </p>

            {slug === "demo" ? <DemoAccounts accounts={DEMO_ACCOUNTS} /> : null}

            <p className="mt-6 border-t pt-5 text-xs text-muted-foreground">
              New pupil or parent? Portal accounts are created by the school after admission.{" "}
              <Link href={`${base}/apply`} className="font-semibold text-[rgb(var(--brand))] hover:underline">
                Apply for admission →
              </Link>
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
