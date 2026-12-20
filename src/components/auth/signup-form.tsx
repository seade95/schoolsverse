"use client";

import * as React from "react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Field, Input } from "@/components/ui/fields";
import { signupAction } from "@/actions/auth";

export function SignupForm({ plan }: { plan?: string }) {
  return (
    <ActionForm action={signupAction} successMessage="Account created!">
      <input type="hidden" name="plan" value={plan ?? "trial"} />
      <Field label="Your full name" htmlFor="name" required>
        <Input id="name" name="name" autoComplete="name" required placeholder="e.g. Kemi Adewale" />
      </Field>
      <Field label="School name" htmlFor="schoolName" required>
        <Input id="schoolName" name="schoolName" required placeholder="e.g. Sunrise Academy" />
      </Field>
      <Field label="Work email" htmlFor="email" required hint="We'll send a verification link to this address.">
        <Input id="email" name="email" type="email" autoComplete="email" required placeholder="you@school.edu.ng" />
      </Field>
      <Field label="Password" htmlFor="password" required hint="At least 8 characters with a letter and a number.">
        <Input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} placeholder="Create a strong password" />
      </Field>
      <SubmitButton variant="gradient" size="lg" className="w-full" pendingText="Creating your school…">
        Create my school account
      </SubmitButton>
    </ActionForm>
  );
}
