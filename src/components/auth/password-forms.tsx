"use client";

import { ActionForm, SubmitButton } from "@/components/action-form";
import { Field, Input } from "@/components/ui/fields";
import { forgotPasswordAction, resetPasswordAction } from "@/actions/auth";

export function ForgotForm() {
  return (
    <ActionForm action={forgotPasswordAction} hideMessage={false}>
      <Field label="Email address" htmlFor="email" required>
        <Input id="email" name="email" type="email" autoComplete="email" required placeholder="you@school.edu.ng" />
      </Field>
      <SubmitButton variant="gradient" size="lg" className="w-full" pendingText="Sending link…">
        Send reset link
      </SubmitButton>
      <p className="rounded-xl bg-muted/60 px-3.5 py-3 text-sm text-muted-foreground">
        In local development without an email provider configured, the reset link is shown in the confirmation message so you can continue.
      </p>
    </ActionForm>
  );
}

export function ResetForm({ token }: { token: string }) {
  return (
    <ActionForm action={resetPasswordAction} successMessage="Password updated">
      <input type="hidden" name="token" value={token} />
      <Field label="New password" htmlFor="password" required hint="At least 8 characters with a letter and a number.">
        <Input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} placeholder="New password" />
      </Field>
      <SubmitButton variant="gradient" size="lg" className="w-full" pendingText="Updating password…">
        Update password
      </SubmitButton>
    </ActionForm>
  );
}
