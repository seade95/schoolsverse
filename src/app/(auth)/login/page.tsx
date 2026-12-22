import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, Info } from "lucide-react";
import { LoginForm } from "@/components/auth/login-form";
import { BRAND } from "@/config/brand";

export const metadata: Metadata = { title: "Login", description: `Sign in to your ${BRAND.name} school account.` };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reset?: string; error?: string; next?: string }> }) {
  const sp = await searchParams;
  return (
    <div>
      <h1 className="text-3xl font-extrabold tracking-tight">Welcome back</h1>
      <p className="mt-2 text-sm text-muted-foreground">Sign in to your school portal or the platform console.</p>

      {sp.reset ? (
        <div role="status" className="mt-5 flex items-start gap-2 rounded-xl border border-success/30 bg-success/10 px-3.5 py-3 text-sm text-success">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> Your password was reset. Sign in with your new password.
        </div>
      ) : null}
      {sp.error === "no-access" ? (
        <div role="alert" className="mt-5 flex items-start gap-2 rounded-xl border border-warning/30 bg-warning/10 px-3.5 py-3 text-sm text-warning">
          <Info className="mt-0.5 h-4 w-4 shrink-0" /> Your account is signed in but is not linked to a school role yet. Please contact your school administrator.
        </div>
      ) : null}

      <div className="mt-7">
        <LoginForm next={sp.next} />
      </div>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        New to {BRAND.name}?{" "}
        <Link href="/signup" className="font-semibold text-[rgb(var(--brand))] hover:underline">
          Create your school free
        </Link>
      </p>

      <div className="mt-8 rounded-2xl border bg-milk-deep/50 p-4">
        <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Try the demo school</p>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Explore Sunrise Academy with different roles.{" "}
          <Link href="/s/demo/login" className="font-semibold text-[rgb(var(--brand))] hover:underline">
            Demo portal logins →
          </Link>
        </p>
      </div>
    </div>
  );
}
