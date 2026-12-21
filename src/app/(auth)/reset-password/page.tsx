import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, AlertTriangle } from "lucide-react";
import { ResetForm } from "@/components/auth/password-forms";

export const metadata: Metadata = { title: "Reset password" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <div>
      <Link href="/login" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to login
      </Link>
      <h1 className="mt-4 text-3xl font-extrabold tracking-tight">Choose a new password</h1>
      <p className="mt-2 text-sm text-muted-foreground">Your new password must be at least 8 characters and include a letter and a number.</p>
      {token ? (
        <div className="mt-7">
          <ResetForm token={token} />
        </div>
      ) : (
        <div role="alert" className="mt-7 flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-sm text-destructive">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            This reset link is missing its token.{" "}
            <Link href="/forgot-password" className="font-semibold underline underline-offset-4">
              Request a new link
            </Link>
            .
          </div>
        </div>
      )}
    </div>
  );
}
