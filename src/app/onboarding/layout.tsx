import Link from "next/link";
import { redirect } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { LogOut } from "lucide-react";
import { getDb } from "@/db";
import { schools, users } from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/providers";
import { logoutAndRedirect } from "@/actions/session";
import { logoutAction } from "@/actions/auth";

export default async function OnboardingLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");
  const db = await getDb();
  const school = (await db.select({ id: schools.id, status: schools.status, slug: schools.slug, onboardingStep: schools.onboardingStep }).from(schools).where(and(eq(schools.ownerUserId, session.userId), isNull(schools.deletedAt))).limit(1))[0];
  if (!school) redirect("/platform");

  async function signOut() {
    "use server";
    await logoutAction();
    redirect("/login");
  }

  return (
    <div className="min-h-dvh bg-muted/20">
      <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur-xl">
        <div className="sv-container flex h-16 items-center justify-between gap-3">
          <Logo href="/" />
          <div className="flex items-center gap-2">
            <span className="hidden text-sm text-muted-foreground sm:inline">Setting up <strong className="text-foreground">{session.user.name}</strong>&rsquo;s school</span>
            {school.status === "active" ? (
              <Link href={`/s/${school.slug}/admin`} className="rounded-xl border px-3 py-2 text-sm font-semibold hover:bg-muted">
                Open admin portal
              </Link>
            ) : null}
            <ThemeToggle />
            <form action={signOut}>
              <button type="submit" aria-label="Sign out" className="inline-flex h-10 w-10 items-center justify-center rounded-xl border bg-background/70 hover:bg-muted">
                <LogOut className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </header>
      <main id="main" className="sv-container py-8 sm:py-10">{children}</main>
      <p className="pb-8 text-center text-xs text-muted-foreground">Progress is saved after every step — you can safely leave and come back.</p>
      <span className="hidden">{logoutAndRedirect.name}</span>
    </div>
  );
}
