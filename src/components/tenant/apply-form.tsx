"use client";

import Link from "next/link";
import { Send } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Field, Input, Select, Textarea } from "@/components/ui/fields";
import { submitApplicationAction } from "@/actions/public";
import { useFingerprint } from "@/components/tenant/use-fp";
import { LEVELS, levelLabel, type LevelKey } from "@/lib/levels";

export function ApplyForm({ slug, levels, base }: { slug: string; levels: LevelKey[]; base: string }) {
  const fp = useFingerprint();
  const today = new Date();
  const maxDob = `${today.getFullYear() - 2}-12-31`;
  return (
    <ActionForm action={submitApplicationAction} successMessage="Application received!">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="sv_fp" value={fp} />

      <fieldset className="space-y-4">
        <legend className="text-base font-extrabold">1. Which class are you applying for?</legend>
        <Field label="Level" htmlFor="level" required hint="Choose the level your child should join. The school will confirm the exact class after assessment.">
          <Select id="level" name="level" required defaultValue="">
            <option value="" disabled>
              Select a level
            </option>
            {levels.map((l) => (
              <option key={l} value={l}>
                {levelLabel(l)} — {LEVELS[l].classes[0]}
                {LEVELS[l].classes.length > 1 ? ` to ${LEVELS[l].classes[LEVELS[l].classes.length - 1]}` : ""}
              </option>
            ))}
          </Select>
        </Field>
      </fieldset>

      <fieldset className="space-y-4 border-t pt-6">
        <legend className="text-base font-extrabold">2. Child&rsquo;s details</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name" htmlFor="firstName" required>
            <Input id="firstName" name="firstName" required autoComplete="off" placeholder="e.g. Zainab" />
          </Field>
          <Field label="Surname / Last name" htmlFor="lastName" required>
            <Input id="lastName" name="lastName" required autoComplete="off" placeholder="e.g. Bello" />
          </Field>
          <Field label="Other names" htmlFor="otherNames" className="sm:col-span-2">
            <Input id="otherNames" name="otherNames" autoComplete="off" placeholder="Optional" />
          </Field>
          <Field label="Gender" htmlFor="gender" required>
            <Select id="gender" name="gender" required defaultValue="">
              <option value="" disabled>
                Select gender
              </option>
              <option value="male">Male</option>
              <option value="female">Female</option>
            </Select>
          </Field>
          <Field label="Date of birth" htmlFor="dateOfBirth" required>
            <Input id="dateOfBirth" name="dateOfBirth" type="date" required max={maxDob} />
          </Field>
        </div>
      </fieldset>

      <fieldset className="space-y-4 border-t pt-6">
        <legend className="text-base font-extrabold">3. Parent / guardian details</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Parent / guardian full name" htmlFor="parentName" required className="sm:col-span-2">
            <Input id="parentName" name="parentName" required autoComplete="name" placeholder="e.g. Ibrahim Bello" />
          </Field>
          <Field label="Email address" htmlFor="parentEmail" required hint="We'll send the application reference and updates here.">
            <Input id="parentEmail" name="parentEmail" type="email" required autoComplete="email" placeholder="you@email.com" />
          </Field>
          <Field label="Phone number" htmlFor="parentPhone" required>
            <Input id="parentPhone" name="parentPhone" type="tel" required autoComplete="tel" placeholder="0803 000 0000" />
          </Field>
          <Field label="Home address" htmlFor="address" className="sm:col-span-2">
            <Input id="address" name="address" autoComplete="street-address" placeholder="Street, city, state" />
          </Field>
        </div>
      </fieldset>

      <fieldset className="space-y-4 border-t pt-6">
        <legend className="text-base font-extrabold">4. Previous school &amp; health notes</legend>
        <Field label="Previous school" htmlFor="previousSchool">
          <Input id="previousSchool" name="previousSchool" placeholder="Name of last school attended (if any)" />
        </Field>
        <Field label="Allergies, medical conditions or special needs" htmlFor="medicalNotes" hint="Optional — this helps us care for your child properly.">
          <Textarea id="medicalNotes" name="medicalNotes" rows={3} placeholder="e.g. Asthma — carries an inhaler" />
        </Field>
        <label className="flex items-start gap-2.5 text-sm text-muted-foreground">
          <input type="checkbox" required className="mt-0.5 h-4 w-4 rounded border-input accent-[hsl(var(--brand))]" />
          <span>
            I confirm the information above is accurate and I agree to the school&rsquo;s{" "}
            <Link href={`${base}/admissions`} className="font-semibold text-[hsl(var(--brand))] underline underline-offset-4">
              admissions policy
            </Link>
            .
          </span>
        </label>
      </fieldset>

      <div className="border-t pt-6">
        <SubmitButton variant="gradient" size="lg" pendingText="Submitting application…" className="w-full sm:w-auto">
          <Send /> Submit application
        </SubmitButton>
        <p className="mt-3 text-xs text-muted-foreground">You will receive an application reference number immediately after submitting.</p>
      </div>
    </ActionForm>
  );
}
