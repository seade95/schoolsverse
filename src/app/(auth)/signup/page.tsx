import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "lucide-react";
import { SignupForm } from "@/components/auth/signup-form";

export const metadata: Metadata = { title: "Create your school", description: "Start your 14-day free trial of Schoolsverse." };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ plan?: string; billing?: string }> }) {
  const sp = await searchParams;
  const planName = sp.plan ? sp.plan.charAt(0).toUpperCase() + sp.plan.slice(1) : null;
  return (
    <div>
      <h1 className="text-3xl font-extrabold tracking-tight">Create your school</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Start your 14-day free trial. No card required — you can pick a paid plan later.{" "}
        {planName ? <span className="font-semibold text-foreground">Selected plan: {planName}.</span> : null}
      </p>
      <ul className="mt-5 grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
        {["All core modules included", "Branded school website", "Parent, student & teacher portals", "Cancel or switch anytime"].map((t) => (
          <li key={t} className="flex items-center gap-2">
            <Check className="h-4 w-4 text-success" /> {t}
          </li>
        ))}
      </ul>
      <div className="mt-7">
        <SignupForm plan={sp.plan} />
      </div>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-[hsl(var(--brand))] hover:underline">
          Sign in
        </Link>
      </p>
      <p className="mt-4 text-center text-xs text-muted-foreground">
        By creating an account you agree to our{" "}
        <Link href="/terms" className="underline underline-offset-4">Terms</Link> and{" "}
        <Link href="/privacy" className="underline underline-offset-4">Privacy Policy</Link>.
      </p>
    </div>
  );
}
