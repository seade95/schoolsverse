"use client";

import * as React from "react";
import Link from "next/link";
import { Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Field, Input } from "@/components/ui/fields";
import { loginAction } from "@/actions/auth";

export function LoginForm({ schoolSlug, portal, next }: { schoolSlug?: string; portal?: string; next?: string }) {
  const [show, setShow] = React.useState(false);
  return (
    <ActionForm action={loginAction} successMessage="Signed in">
      {schoolSlug ? <input type="hidden" name="school" value={schoolSlug} /> : null}
      {portal ? <input type="hidden" name="portal" value={portal} /> : null}
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <Field label="Email address" htmlFor="email">
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input id="email" name="email" type="email" autoComplete="email" required placeholder="you@school.edu.ng" className="pl-10" defaultValue={schoolSlug ? "" : undefined} />
        </div>
      </Field>
      <Field label="Password" htmlFor="password">
        <div className="relative">
          <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input id="password" name="password" type={show ? "text" : "password"} autoComplete="current-password" required placeholder="Enter your password" className="pl-10 pr-11" />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? "Hide password" : "Show password"}
            className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:bg-lightgreen-50 hover:text-foreground"
          >
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </Field>
      <div className="flex items-center justify-between">
        <label className="inline-flex items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" name="remember" className="h-4 w-4 rounded border-input accent-[rgb(var(--brand))]" /> Remember me
        </label>
        <Link href="/forgot-password" className="text-sm font-semibold text-[rgb(var(--brand))] hover:underline">
          Forgot password?
        </Link>
      </div>
      <SubmitButton variant="gradient" size="lg" className="w-full" pendingText="Signing in…">
        Sign in
      </SubmitButton>
    </ActionForm>
  );
}

export interface DemoAccount {
  role: string;
  label: string;
  email: string;
  password: string;
}

export function DemoAccounts({ accounts }: { accounts: DemoAccount[] }) {
  const [active, setActive] = React.useState<string | null>(null);
  const fill = (a: DemoAccount) => {
    const email = document.getElementById("email") as HTMLInputElement | null;
    const password = document.getElementById("password") as HTMLInputElement | null;
    if (email) email.value = a.email;
    if (password) password.value = a.password;
    setActive(a.email);
  };
  return (
    <div className="mt-6">
      <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">Demo accounts — tap to fill</p>
      <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
        {accounts.map((a) => (
          <button
            key={a.email}
            type="button"
            onClick={() => fill(a)}
            className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-colors hover:bg-lightgreen-50 ${
              active === a.email ? "border-[rgb(var(--brand))] bg-[rgb(var(--brand) / 0.06)]" : "bg-milk"
            }`}
          >
            <span>
              <span className="block font-bold">{a.label}</span>
              <span className="block truncate font-mono text-[10px] text-muted-foreground">{a.email}</span>
            </span>
            <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">{a.password}</span>
          </button>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">After filling, press &ldquo;Sign in&rdquo;. All demo data is fictional and reset with the seed script.</p>
    </div>
  );
}
