import Link from "next/link";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { resolvePortal } from "@/lib/rbac";
import { logoutAction } from "@/actions/auth";
import { PlainSubmit } from "@/components/action-form";
import { SecurityForms } from "@/components/settings/security-forms";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata = { title: "Account & security" };

export default async function SecuritySettingsPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/settings/security");
  const db = await getDb();
  const user = (await db.select().from(s.users).where(eq(s.users.id, session.userId)).limit(1))[0];
  if (!user) redirect("/login");

  let backHref = "/";
  let backLabel = "Back to home";
  let schoolName: string | null = null;
  if (session.schoolId) {
    const school = (await db.select().from(s.schools).where(eq(s.schools.id, session.schoolId)).limit(1))[0];
    if (school) {
      schoolName = school.name;
      const mem = (await db.select().from(s.memberships).where(and(eq(s.memberships.schoolId, school.id), eq(s.memberships.userId, user.id))).limit(1))[0];
      const portal = resolvePortal(mem?.rolesJson ?? [], session.activeRole || undefined);
      backHref = portal ? `/s/${school.slug}/${portal}` : `/s/${school.slug}`;
      backLabel = `Back to ${school.name}`;
    }
  } else if (user.isSuperAdmin) {
    backHref = "/platform";
    backLabel = "Back to platform admin";
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[hsl(var(--brand))] text-[hsl(var(--brand-foreground))]">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-base font-extrabold leading-tight">Account &amp; security</p>
              <p className="truncate text-xs text-muted-foreground">{user.email}{schoolName ? ` · ${schoolName}` : ""}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={backHref}
              className={cn("inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors hover:bg-muted")}
            >
              <ArrowLeft className="h-3.5 w-3.5" /> <span className="hidden sm:inline">{backLabel}</span><span className="sm:hidden">Back</span>
            </Link>
            <form action={logoutAction}>
              <PlainSubmit variant="ghost" size="sm" pendingText="Signing out…">Sign out</PlainSubmit>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Your account</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your profile, password and two-factor authentication. These settings apply to every school you belong to on Schoolsverse.
          </p>
        </div>
        <SecurityForms
          name={user.name}
          email={user.email}
          phone={user.phone}
          totpEnabled={!!user.totpEnabled}
          emailVerified={!!user.emailVerifiedAt}
        />
      </main>
    </div>
  );
}
