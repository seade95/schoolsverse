"use client";

import * as React from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Check, CheckCircle2, Circle, Globe, Loader2, Palette, PartyPopper, Rocket, School, CalendarDays, Users, BookOpen, Sparkles } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Field, Input, Textarea, Select, Checkbox } from "@/components/ui/fields";
import { Button } from "@/components/ui/button";
import { BrandPicker } from "@/components/settings/brand-picker";
import { saveOnboardingStep } from "@/actions/onboarding";
import { LEVEL_KEYS, LEVELS } from "@/lib/levels";
import { cn, formatMoney } from "@/lib/utils";

export interface WizardSchool {
  id: string;
  name: string;
  slug: string;
  motto: string;
  address: string;
  city: string;
  state: string;
  phone: string;
  email: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  calendarType: "terms" | "semesters";
  admissionPattern: string;
  weights: { ca1: number; ca2: number; exam: number };
  onboardingStep: number;
}

const STEPS = [
  { n: 0, title: "School details", icon: School },
  { n: 1, title: "School address", icon: Globe },
  { n: 2, title: "Levels", icon: BookOpen },
  { n: 3, title: "Branding", icon: Palette },
  { n: 4, title: "Academic calendar", icon: CalendarDays },
  { n: 5, title: "Academics", icon: Sparkles },
  { n: 6, title: "Invite staff", icon: Users },
  { n: 7, title: "Go live", icon: Rocket },
];

export function OnboardingWizard({
  school,
  levels,
  tagline,
  domain,
  isTemp,
  counts,
  currentSession,
  staffCount,
}: {
  school: WizardSchool;
  levels: string[];
  tagline: string;
  domain: string;
  isTemp: boolean;
  counts: { classes: number; arms: number; subjects: number };
  currentSession: { name: string; terms: { name: string; startDate: string; endDate: string }[] } | null;
  staffCount: number;
}) {
  const step = Math.min(7, Math.max(0, school.onboardingStep));
  const current = STEPS[step];
  const reduce = useReducedMotion();

  return (
    <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
      {/* Step nav */}
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <ol className="grid grid-cols-4 gap-2 lg:grid-cols-1">
          {STEPS.map((s) => {
            const done = s.n < step;
            const active = s.n === step;
            return (
              <li
                key={s.n}
                className={cn(
                  "flex flex-col items-center gap-1.5 rounded-xl border px-2 py-2.5 text-center lg:flex-row lg:gap-3 lg:px-3 lg:py-2.5 lg:text-left",
                  active ? "border-transparent bg-[rgb(var(--brand))] text-white shadow-glow" : done ? "border-success/30 bg-success/10 text-foreground" : "bg-card text-muted-foreground",
                )}
              >
                <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold", active ? "bg-white/20" : done ? "bg-success/20 text-success" : "bg-muted")}>
                  {done ? <Check className="h-3.5 w-3.5" /> : s.n + 1}
                </span>
                <span className="text-[11px] font-semibold leading-tight lg:text-sm">{s.title}</span>
              </li>
            );
          })}
        </ol>
      </aside>

      <section className="min-w-0">
        <motion.div
          key={step}
          initial={reduce ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="sv-card p-6 sm:p-8"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[rgb(var(--brand) / 0.1)] text-[rgb(var(--brand))]">
              <current.icon className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Step {step + 1} of 8</p>
              <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">{current.title}</h2>
            </div>
          </div>

          <div className="mt-6">
            {step === 0 ? <StepDetails school={school} /> : null}
            {step === 1 ? <StepSlug school={school} domain={domain} isTemp={isTemp} /> : null}
            {step === 2 ? <StepLevels levels={levels} counts={counts} /> : null}
            {step === 3 ? <StepBranding school={school} tagline={tagline} /> : null}
            {step === 4 ? <StepCalendar school={school} currentSession={currentSession} /> : null}
            {step === 5 ? <StepAcademics school={school} counts={counts} /> : null}
            {step === 6 ? <StepInvites staffCount={staffCount} /> : null}
            {step === 7 ? <StepGoLive school={school} domain={domain} levels={levels} counts={counts} currentSession={currentSession} staffCount={staffCount} isTemp={isTemp} /> : null}
          </div>
        </motion.div>
      </section>
    </div>
  );
}

/* --------------------------------- Step 0 --------------------------------- */

function StepDetails({ school }: { school: WizardSchool }) {
  return (
    <ActionForm action={saveOnboardingStep} successMessage="School details saved">
      <input type="hidden" name="step" value="0" />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="School name" htmlFor="name" required className="sm:col-span-2">
          <Input id="name" name="name" defaultValue={school.name} required placeholder="e.g. Sunrise Academy" />
        </Field>
        <Field label="Motto" htmlFor="motto" className="sm:col-span-2">
          <Input id="motto" name="motto" defaultValue={school.motto} placeholder="Knowledge, Character, Service" />
        </Field>
        <Field label="Street address" htmlFor="address" className="sm:col-span-2">
          <Input id="address" name="address" defaultValue={school.address} placeholder="12 Adeniyi Jones Avenue" />
        </Field>
        <Field label="City" htmlFor="city">
          <Input id="city" name="city" defaultValue={school.city} placeholder="Ikeja" />
        </Field>
        <Field label="State" htmlFor="state">
          <Input id="state" name="state" defaultValue={school.state} placeholder="Lagos" />
        </Field>
        <Field label="Phone" htmlFor="phone">
          <Input id="phone" name="phone" defaultValue={school.phone} placeholder="+234 800 000 0000" />
        </Field>
        <Field label="Public email" htmlFor="email">
          <Input id="email" name="email" type="email" defaultValue={school.email} placeholder="hello@yourschool.ng" />
        </Field>
      </div>
      <SubmitButton variant="gradient">Save &amp; continue <ArrowRight /></SubmitButton>
    </ActionForm>
  );
}

/* --------------------------------- Step 1 --------------------------------- */

function StepSlug({ school, domain, isTemp }: { school: WizardSchool; domain: string; isTemp: boolean }) {
  const [value, setValue] = React.useState(isTemp ? "" : school.slug);
  const [state, setState] = React.useState<{ status: "idle" | "checking" | "ok" | "bad"; reason?: string; slug?: string }>({ status: isTemp ? "idle" : "ok" });
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const check = React.useCallback(
    (raw: string) => {
      const slug = raw.toLowerCase().replace(/[^a-z0-9-]/g, "");
      if (!slug) {
        setState({ status: "idle" });
        return;
      }
      setState({ status: "checking" });
      fetch(`/api/tenant/check-slug?slug=${encodeURIComponent(slug)}&schoolId=${encodeURIComponent(school.id)}`)
        .then((r) => r.json())
        .then((d: { available: boolean; reason?: string; slug?: string }) => setState({ status: d.available ? "ok" : "bad", reason: d.reason, slug: d.slug }))
        .catch(() => setState({ status: "bad", reason: "Could not check availability. Try again." }));
    },
    [school.id],
  );

  React.useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (!value) return;
    timer.current = setTimeout(() => check(value), 350);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [value, check]);

  const finalSlug = state.slug || value;
  return (
    <ActionForm action={saveOnboardingStep} successMessage="School address saved">
      <input type="hidden" name="step" value="1" />
      <Field label="Choose your school address" htmlFor="slug" required hint="Lowercase letters, numbers and hyphens. 3–40 characters. This becomes your website and portal address.">
        <div className="flex items-stretch overflow-hidden rounded-xl border border-input bg-milk shadow-sm focus-within:ring-2 focus-within:ring-ring">
          <input
            id="slug"
            name="slug"
            value={value}
            onChange={(e) => setValue(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
            className="h-11 min-w-0 flex-1 bg-transparent px-3.5 text-sm outline-none"
            placeholder="sunrise"
            autoComplete="off"
            spellCheck={false}
            aria-describedby="slug-preview"
            required
          />
          <span className="hidden items-center border-l bg-milk-deep/60 px-3 text-sm text-muted-foreground sm:flex">.{domain}</span>
        </div>
      </Field>
      <div id="slug-preview" className="rounded-xl border bg-milk-deep/50 px-4 py-3 text-sm" aria-live="polite">
        {state.status === "idle" ? (
          <span className="text-muted-foreground">Type a name to see your school address.</span>
        ) : state.status === "checking" ? (
          <span className="flex items-center gap-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Checking availability…</span>
        ) : state.status === "ok" ? (
          <span className="flex items-start gap-2 text-success">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <strong className="font-semibold">{finalSlug}</strong> is available!
              <span className="block text-xs text-muted-foreground">{finalSlug}.{domain} and /s/{finalSlug}</span>
            </span>
          </span>
        ) : (
          <span className="text-destructive">{state.reason ?? "That address is not available."}</span>
        )}
      </div>
      <div className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
        <p className="font-semibold text-foreground">Already have a domain like sunrise.edu.ng?</p>
        <p className="mt-1">You can connect it later from Admin → Settings → Domain. Your school will also always be reachable at <code className="rounded bg-muted px-1.5 py-0.5 text-xs">/s/{finalSlug || "your-school"}</code>.</p>
      </div>
      <SubmitButton variant="gradient" disabled={state.status === "checking" || state.status === "bad" || !value}>
        Save &amp; continue <ArrowRight />
      </SubmitButton>
    </ActionForm>
  );
}

/* --------------------------------- Step 2 --------------------------------- */

function StepLevels({ levels, counts }: { levels: string[]; counts: { classes: number; arms: number; subjects: number } }) {
  const [selected, setSelected] = React.useState<string[]>(levels.length ? levels : ["primary"]);
  const toggle = (key: string) => setSelected((cur) => (cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]));
  const totalClasses = LEVEL_KEYS.filter((k) => selected.includes(k)).reduce((n, k) => n + LEVELS[k].classes.length, 0);
  const totalSubjects = LEVEL_KEYS.filter((k) => selected.includes(k)).reduce((n, k) => n + LEVELS[k].subjects.length, 0);
  return (
    <ActionForm action={saveOnboardingStep} successMessage="Levels saved">
      <input type="hidden" name="step" value="2" />
      <p className="text-sm text-muted-foreground">Select every level your school runs. We&rsquo;ll generate the right classes, arms and subjects with the correct grading system for each level.</p>
      <div className="grid gap-3 sm:grid-cols-2" role="group" aria-label="School levels">
        {LEVEL_KEYS.map((key) => {
          const def = LEVELS[key];
          const on = selected.includes(key);
          return (
            <label
              key={key}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-all",
                on ? "border-[rgb(var(--brand))] bg-[rgb(var(--brand) / 0.06)] shadow-soft" : "hover:bg-milk-deep/60",
              )}
            >
              <Checkbox name="levels" value={key} checked={on} onChange={() => toggle(key)} className="mt-0.5" />
              <span>
                <span className="block text-sm font-bold">{def.label}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">{def.classes.join(" · ")}</span>
                <span className="mt-1.5 inline-block rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                  {def.grading === "waec" ? "WAEC A1–F9" : def.grading === "primary" ? "Primary A–F" : "Developmental"}
                </span>
              </span>
            </label>
          );
        })}
      </div>
      <div className="rounded-xl bg-milk-deep/60 px-4 py-3 text-sm text-muted-foreground">
        {selected.length === 0 ? "Select at least one level." : <>We&rsquo;ll create <strong className="text-foreground">{totalClasses} classes</strong> and <strong className="text-foreground">{totalSubjects} subjects</strong> for the selected levels.</>}
        {counts.classes > 0 ? <span className="block text-xs">Your school already has {counts.classes} classes, {counts.arms} arms and {counts.subjects} subjects; existing classes are kept.</span> : null}
      </div>
      <SubmitButton variant="gradient" disabled={selected.length === 0}>Save levels &amp; continue <ArrowRight /></SubmitButton>
    </ActionForm>
  );
}

/* --------------------------------- Step 3 --------------------------------- */

function StepBranding({ school, tagline }: { school: WizardSchool; tagline: string }) {
  return (
    <ActionForm action={saveOnboardingStep} successMessage="Branding saved">
      <input type="hidden" name="step" value="3" />
      <BrandPicker
        initialPrimary={school.primaryColor}
        initialSecondary={school.secondaryColor}
        initialAccent={school.accentColor}
        schoolName={school.name || "Your school"}
        motto={school.motto || "Knowledge, Character, Service"}
        idPrefix="onboarding-brand"
      />
      <Field label="Tagline / slogan" htmlFor="tagline">
        <Input id="tagline" name="tagline" defaultValue={tagline} placeholder="Raising confident, curious learners" />
      </Field>
      <SubmitButton variant="gradient">Save branding &amp; continue <ArrowRight /></SubmitButton>
    </ActionForm>
  );
}

/* --------------------------------- Step 4 --------------------------------- */

function StepCalendar({ school, currentSession }: { school: WizardSchool; currentSession: { name: string; terms: { name: string; startDate: string; endDate: string }[] } | null }) {
  const d = new Date();
  const y = d.getMonth() >= 8 ? d.getFullYear() : d.getFullYear() - 1;
  const defaultName = `${y}/${y + 1}`;
  const [type, setType] = React.useState<"terms" | "semesters">(school.calendarType);
  if (currentSession) {
    return (
      <div className="space-y-5">
        <div className="flex items-start gap-3 rounded-xl border border-success/30 bg-success/10 p-4 text-sm">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />
          <div>
            <p className="font-semibold">Academic calendar is ready</p>
            <p className="text-muted-foreground">Session {currentSession.name} with {currentSession.terms.length} {currentSession.terms.length === 3 ? "terms" : "semesters"}.</p>
          </div>
        </div>
        <ul className="divide-y rounded-2xl border">
          {currentSession.terms.map((t) => (
            <li key={t.name} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
              <span className="font-semibold">{t.name}</span>
              <span className="text-muted-foreground">{t.startDate} → {t.endDate}</span>
            </li>
          ))}
        </ul>
        <ActionForm action={saveOnboardingStep} successMessage="Calendar saved">
          <input type="hidden" name="step" value="4" />
          <input type="hidden" name="calendarType" value={school.calendarType} />
          <input type="hidden" name="sessionName" value={currentSession.name} />
          <input type="hidden" name="startDate" value={currentSession.terms[0]?.startDate ?? `${y}-09-01`} />
          <input type="hidden" name="endDate" value={currentSession.terms[currentSession.terms.length - 1]?.endDate ?? `${y + 1}-07-31`} />
          <SubmitButton variant="gradient">Continue <ArrowRight /></SubmitButton>
        </ActionForm>
      </div>
    );
  }
  return (
    <ActionForm action={saveOnboardingStep} successMessage="Academic calendar created">
      <input type="hidden" name="step" value="4" />
      <p className="text-sm text-muted-foreground">Create your current academic session. We&rsquo;ll split it into {type === "terms" ? "three terms" : "two semesters"} automatically — you can adjust dates later in Admin → Academics.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Session name" htmlFor="sessionName" required hint="Format: 2026/2027">
          <Input id="sessionName" name="sessionName" defaultValue={defaultName} placeholder="2026/2027" required pattern="\d{4}/\d{4}" />
        </Field>
        <Field label="Calendar type" htmlFor="calendarType" required>
          <Select id="calendarType" name="calendarType" value={type} onChange={(e) => setType(e.target.value as "terms" | "semesters")}>
            <option value="terms">Three terms per session</option>
            <option value="semesters">Two semesters per session</option>
          </Select>
        </Field>
        <Field label="Session start date" htmlFor="startDate" required>
          <Input id="startDate" name="startDate" type="date" defaultValue={`${y}-09-08`} required />
        </Field>
        <Field label="Session end date" htmlFor="endDate" required>
          <Input id="endDate" name="endDate" type="date" defaultValue={`${y + 1}-07-17`} required />
        </Field>
      </div>
      <SubmitButton variant="gradient">Create calendar &amp; continue <ArrowRight /></SubmitButton>
    </ActionForm>
  );
}

/* --------------------------------- Step 5 --------------------------------- */

function StepAcademics({ school, counts }: { school: WizardSchool; counts: { classes: number; arms: number; subjects: number } }) {
  const [ca1, setCa1] = React.useState(school.weights.ca1);
  const [ca2, setCa2] = React.useState(school.weights.ca2);
  const exam = 100 - ca1 - ca2;
  const valid = ca1 >= 0 && ca2 >= 0 && exam >= 0;
  return (
    <ActionForm action={saveOnboardingStep} successMessage="Academic settings saved">
      <input type="hidden" name="step" value="5" />
      <div className="grid grid-cols-3 gap-3">
        <Stat label="Classes" value={counts.classes} />
        <Stat label="Arms" value={counts.arms} />
        <Stat label="Subjects" value={counts.subjects} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Admission number pattern" htmlFor="admissionPattern" required hint="Tokens: {YEAR} and {SEQ:4} (zero-padded sequence). Example: SA/{YEAR}/{SEQ:4}">
          <Input id="admissionPattern" name="admissionPattern" defaultValue={school.admissionPattern} required />
        </Field>
        <div className="rounded-xl bg-milk-deep/60 px-4 py-3 text-sm text-muted-foreground">
          Preview: <strong className="text-foreground">{school.admissionPattern.replace("{YEAR}", String(new Date().getFullYear())).replace("{SEQ:4}", "0001")}</strong>
        </div>
      </div>
      <div>
        <p className="text-sm font-semibold">Assessment weights (must total 100)</p>
        <div className="mt-2 grid grid-cols-3 gap-3">
          <Field label="CA 1" htmlFor="ca1">
            <Input id="ca1" name="ca1" type="number" min={0} max={100} value={ca1} onChange={(e) => setCa1(Math.max(0, Math.min(100, Number(e.target.value) || 0)))} />
          </Field>
          <Field label="CA 2" htmlFor="ca2">
            <Input id="ca2" name="ca2" type="number" min={0} max={100} value={ca2} onChange={(e) => setCa2(Math.max(0, Math.min(100, Number(e.target.value) || 0)))} />
          </Field>
          <Field label="Exam" htmlFor="exam">
            <Input id="exam" name="exam" type="number" value={exam} readOnly className="bg-milk-deep/60" />
          </Field>
        </div>
        <p className={cn("mt-2 text-xs", valid ? "text-muted-foreground" : "font-semibold text-destructive")}>
          {valid ? "Early years (Creche, KG, Nursery) use developmental ratings instead of numeric scores." : "CA 1 + CA 2 cannot exceed 100."}
        </p>
      </div>
      <SubmitButton variant="gradient" disabled={!valid}>Save &amp; continue <ArrowRight /></SubmitButton>
    </ActionForm>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border bg-milk p-4 text-center">
      <p className="text-2xl font-extrabold">{value}</p>
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
    </div>
  );
}

/* --------------------------------- Step 6 --------------------------------- */

function StepInvites({ staffCount }: { staffCount: number }) {
  const [lines, setLines] = React.useState("");
  const parsed = lines
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  return (
    <ActionForm action={saveOnboardingStep} successMessage="Invitations sent (when email is configured)">
      <input type="hidden" name="step" value="6" />
      <p className="text-sm text-muted-foreground">
        Add your leadership team and teachers now, or skip and invite them later from <strong>Admin → Staff</strong>. Each person gets a secure link to set their password.
        {staffCount > 0 ? <span className="block text-xs">You already have {staffCount} staff member(s).</span> : null}
      </p>
      <Field label="Staff to invite — one per line" htmlFor="invites" hint="Format: email, role, full name. Roles: teacher, principal, vice_principal, bursar, registrar, librarian, school_admin">
        <Textarea
          id="invites"
          name="invites"
          value={lines}
          onChange={(e) => setLines(e.target.value)}
          rows={6}
          className="font-mono text-xs"
          placeholder={"grace.adeola@yourschool.ng, teacher, Grace Adeola\njohn.okafor@yourschool.ng, bursar, John Okafor"}
        />
      </Field>
      {parsed.length > 0 ? <p className="text-xs text-muted-foreground">{parsed.length} invite(s) will be sent.</p> : null}
      <div className="flex flex-wrap gap-2">
        <SubmitButton variant="gradient">{parsed.length ? `Send ${parsed.length} invite(s) & continue` : "Skip for now"} <ArrowRight /></SubmitButton>
      </div>
    </ActionForm>
  );
}

/* --------------------------------- Step 7 --------------------------------- */

function StepGoLive({ school, domain, levels, counts, currentSession, staffCount, isTemp }: { school: WizardSchool; domain: string; levels: string[]; counts: { classes: number; arms: number; subjects: number }; currentSession: { name: string; terms: unknown[] } | null; staffCount: number; isTemp: boolean }) {
  const checks = [
    { ok: !isTemp, label: "School address chosen", detail: `${school.slug}.${domain}` },
    { ok: levels.length > 0, label: "Levels selected", detail: levels.map((l) => LEVELS[l as keyof typeof LEVELS]?.label ?? l).join(", ") || "None yet" },
    { ok: Boolean(currentSession), label: "Academic calendar created", detail: currentSession ? `${currentSession.name} · ${currentSession.terms.length} ${currentSession.terms.length === 3 ? "terms" : "semesters"}` : "Not yet" },
    { ok: counts.classes > 0, label: "Classes & subjects generated", detail: `${counts.classes} classes · ${counts.subjects} subjects` },
  ];
  const ready = checks.every((c) => c.ok);
  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">Review your setup. When you go live, your branded school website and portals become available to staff, parents and students.</p>
      <ul className="divide-y rounded-2xl border">
        {checks.map((c) => (
          <li key={c.label} className="flex items-center gap-3 px-4 py-3.5">
            {c.ok ? <CheckCircle2 className="h-5 w-5 shrink-0 text-success" /> : <Circle className="h-5 w-5 shrink-0 text-muted-foreground" />}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{c.label}</p>
              <p className="truncate text-xs text-muted-foreground">{c.detail}</p>
            </div>
          </li>
        ))}
        <li className="flex items-center gap-3 px-4 py-3.5">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-success" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Staff invited</p>
            <p className="text-xs text-muted-foreground">{staffCount} staff member(s) · you can add more any time</p>
          </div>
        </li>
      </ul>
      {ready ? (
        <ActionForm action={saveOnboardingStep} successMessage="Your school is live!">
          <input type="hidden" name="step" value="7" />
          <div className="rounded-2xl border border-[rgb(var(--brand) / 0.3)] bg-[rgb(var(--brand) / 0.06)] p-5">
            <p className="flex items-center gap-2 font-bold"><PartyPopper className="h-5 w-5 text-[rgb(var(--green-500))]" /> You&rsquo;re ready to launch {school.name}!</p>
            <p className="mt-1 text-sm text-muted-foreground">Your homepage will be live at:</p>
            <p className="mt-1 break-all font-mono text-sm font-semibold text-[rgb(var(--brand))]">/s/{school.slug} · {school.slug}.{domain}</p>
          </div>
          <SubmitButton variant="gradient" size="lg"><Rocket /> Go live &amp; open my admin portal</SubmitButton>
        </ActionForm>
      ) : (
        <div className="rounded-xl border border-warning/30 bg-warning/10 p-4 text-sm text-warning">
          Some items still need attention. Go back to the incomplete steps above (refresh this page to see the latest progress) — your progress is saved after every step.
        </div>
      )}
      <p className="text-xs text-muted-foreground">Prices for reference: Basic {formatMoney(25000)}/mo · Pro {formatMoney(60000)}/mo · Enterprise {formatMoney(150000)}/mo. You are on the free trial and will not be charged today.</p>
      {!ready ? (
        <Button variant="outline" onClick={() => window.location.reload()}>
          Refresh progress
        </Button>
      ) : null}
    </div>
  );
}


