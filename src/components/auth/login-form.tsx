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
            className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </Field>
      <div className="flex items-center justify-between">
        <label className="inline-flex items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" name="remember" className="h-4 w-4 rounded border-input accent-[hsl(var(--brand))]" /> Remember me
        </label>
        <Link href="/forgot-password" className="text-sm font-semibold text-[hsl(var(--brand))] hover:underline">
          Forgot password?
        </Link>
      </div>
      <SubmitButton variant="gradient" size="lg" className="w-full" pendingText="Signing in…">
        Sign in
      </SubmitButton>
    </ActionForm>
  );
}

export function DemoAccounts({ email, password }: { email: string; password: string }) {
  const [state, setState] = React.useState({ email, password });
  return null;
}
