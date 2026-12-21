"use client";

import { Send } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Field, Input, Textarea } from "@/components/ui/fields";
import { sendContactAction } from "@/actions/public";
import { useFingerprint } from "@/components/tenant/use-fp";

export function ContactForm({ slug }: { slug: string }) {
  const fp = useFingerprint();
  return (
    <ActionForm action={sendContactAction} successMessage="Message sent" resetOnSuccess>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="sv_fp" value={fp} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" htmlFor="c-name" required>
          <Input id="c-name" name="name" required autoComplete="name" placeholder="e.g. Adaeze Okafor" />
        </Field>
        <Field label="Email address" htmlFor="c-email" required>
          <Input id="c-email" name="email" type="email" required autoComplete="email" placeholder="you@email.com" />
        </Field>
        <Field label="Phone number" htmlFor="c-phone">
          <Input id="c-phone" name="phone" type="tel" autoComplete="tel" placeholder="0803 000 0000" />
        </Field>
        <Field label="Subject" htmlFor="c-subject">
          <Input id="c-subject" name="subject" placeholder="Admissions enquiry" />
        </Field>
      </div>
      <Field label="Message" htmlFor="c-message" required>
        <Textarea id="c-message" name="message" rows={5} required minLength={5} maxLength={3000} placeholder="How can we help you?" />
      </Field>
      <SubmitButton variant="gradient" size="lg" pendingText="Sending message…">
        <Send /> Send message
      </SubmitButton>
    </ActionForm>
  );
}
