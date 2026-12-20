import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ForgotForm } from "@/components/auth/password-forms";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <div>
      <Link href="/login" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to login
      </Link>
      <h1 className="mt-4 text-3xl font-extrabold tracking-tight">Forgot your password?</h1>
      <p className="mt-2 text-sm text-muted-foreground">Enter the email address linked to your account and we&rsquo;ll send you a secure link to choose a new password.</p>
      <div className="mt-7">
        <ForgotForm />
      </div>
    </div>
  );
}
