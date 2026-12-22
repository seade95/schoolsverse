import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, XCircle } from "lucide-react";
import { verifyEmailAction } from "@/actions/auth";

export const metadata: Metadata = { title: "Verify email" };

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const result = token ? await verifyEmailAction(token) : { ok: false, message: "This verification link is missing its token." };
  return (
    <div className="text-center">
      <div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl ${result.ok ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}`}>
        {result.ok ? <CheckCircle2 className="h-8 w-8" /> : <XCircle className="h-8 w-8" />}
      </div>
      <h1 className="mt-5 text-3xl font-extrabold tracking-tight">{result.ok ? "Email verified" : "Link not valid"}</h1>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{result.message}</p>
      <div className="mt-7 flex flex-col gap-2">
        <Link href={result.ok ? "/login" : "/login"} className="inline-flex h-11 items-center justify-center rounded-xl bg-[rgb(var(--brand))] px-5 text-sm font-semibold text-white">
          Continue to login
        </Link>
        <Link href="/" className="inline-flex h-11 items-center justify-center rounded-xl border px-5 text-sm font-semibold">
          Back to homepage
        </Link>
      </div>
    </div>
  );
}
