import Link from "next/link";
import { redirect } from "next/navigation";
import { and, eq, isNull, ne, sql } from "drizzle-orm";
import { ArrowLeft, Globe, ShieldCheck } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { logoutAction } from "@/actions/auth";
import { stopImpersonationAction } from "@/actions/platform";
import { ActionForm, PlainSubmit } from "@/components/action-form";
import { PlatformNav } from "@/components/platform/platform-nav";
import { BRAND } from "@/config/brand";

export const dynamic = "force-dynamic";

export const metadata = { title: "Platform admin" };

export default async function PlatformLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login?next=/platform");
  if (!session.user.isSuperAdmin) redirect("/");

  const db = await getDb();
  const openRows = await db
    .select({ n: sql<number>`count(*)` })
    .from(s.supportTickets)
    .where(ne(s.supportTickets.status, "resolved"));
  const openTickets = Number(openRows[0]?.n ?? 0);

  let impersonating: { name: string; slug: string } | null = null;
  if (session.schoolId) {
    const row = (await db.select({ name: s.schools.name, slug: s.schools.slug }).from(s.schools).where(eq(s.schools.id, session.schoolId)).limit(1))[0];
    if (row) impersonating = row;
  }

  return (
    <div className="min-h-screen bg-muted/30">
      {impersonating ? (
        <div className="border-b border-amber-500/40 bg-amber-500/15">
          <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-2.5 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p className="font-semibold text-amber-950 dark:text-amber-100">
              Impersonation active — you are viewing <strong>{impersonating.name}</strong> as audited platform staff.
            </p>
            <div className="flex items-center gap-2">
              <Link href={`/s/${impersonating.slug}/admin`} className="inline-flex items-center gap-1.5 rounded-lg border border-amber-700/30 px-2.5 py-1 text-xs font-bold hover:bg-amber-500/20">
                <Globe className="h-3.5 w-3.5" /> Open school admin
              </Link>
              <ActionForm action={stopImpersonationAction} className="!space-y-0">
                <PlainSubmit size="sm" variant="outline" pendingText="Returning…">
                  <ArrowLeft /> Return to platform
                </PlainSubmit>
              </ActionForm>
            </div>
          </div>
        </div>
      ) : null}
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link href="/platform" className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[linear-gradient(135deg,hsl(var(--brand)),hsl(var(--brand-2)))] text-[hsl(var(--brand-foreground))]">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-extrabold leading-tight">{BRAND.name}</span>
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[hsl(var(--brand))]">Platform console</span>
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <Link href="/" className="hidden rounded-lg border px-3 py-1.5 text-xs font-semibold hover:bg-muted sm:inline-flex">
              View site
            </Link>
            <Link href="/settings/security" className="hidden items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold hover:bg-muted md:inline-flex">
              {session.user.name}
            </Link>
            <form action={logoutAction}>
              <PlainSubmit variant="ghost" size="sm" pendingText="Signing out…">Sign out</PlainSubmit>
            </form>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row">
        <aside className="lg:w-56 lg:shrink-0">
          <div className="sv-card p-2 lg:sticky lg:top-6">
            <PlatformNav openTickets={openTickets} />
          </div>
        </aside>
        <main id="main" className="min-w-0 flex-1">
          {children}
        </main>
      </div>
    </div>
  );
}
