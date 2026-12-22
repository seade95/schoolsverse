"use client";

import * as React from "react";
import { KeyRound, Printer, Search, ShieldCheck } from "lucide-react";
import { checkResultAction, type CheckResultState } from "@/actions/public";
import { useFingerprint } from "@/components/tenant/use-fp";
import { Field, Input } from "@/components/ui/fields";
import { Button } from "@/components/ui/button";
import { ReportCardView } from "@/components/results/report-card";

const initial: CheckResultState = { ok: false, report: null };

export function ResultChecker({ slug }: { slug: string }) {
  const [state, action, pending] = React.useActionState(checkResultAction, initial);
  const fp = useFingerprint();
  const report = state.report;

  return (
    <div className="space-y-8">
      <form action={action} className="rounded-3xl border bg-card p-6 shadow-soft sm:p-8" noValidate>
        <input type="hidden" name="slug" value={slug} />
        <input type="hidden" name="sv_fp" value={fp} />
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[rgb(var(--brand) / 0.1)] text-[rgb(var(--brand))]">
            <KeyRound className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-lg font-extrabold tracking-tight">Enter your result checker details</h2>
            <p className="text-xs text-muted-foreground">Use the scratch card issued by the school bursary.</p>
          </div>
        </div>
        {!state.ok && state.message ? (
          <div role="alert" className="mt-5 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm font-semibold text-destructive">
            {state.message}
          </div>
        ) : null}
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <Field label="Admission number" htmlFor="rc-adm" required>
            <Input id="rc-adm" name="admissionNumber" required placeholder="SA/2026/0001" className="font-mono uppercase" autoComplete="off" />
          </Field>
          <Field label="Card serial number" htmlFor="rc-serial" required>
            <Input id="rc-serial" name="serial" required placeholder="SA-RC-0001" className="font-mono uppercase" autoComplete="off" />
          </Field>
          <Field label="PIN" htmlFor="rc-pin" required>
            <Input id="rc-pin" name="pin" required placeholder="6-digit PIN" inputMode="numeric" className="font-mono" autoComplete="off" />
          </Field>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button type="submit" variant="gradient" size="lg" disabled={pending}>
            <Search /> {pending ? "Checking result…" : "View result"}
          </Button>
          <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5" /> Each card is bound to one student for security.
          </p>
        </div>
      </form>

      {report ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-semibold text-success">{state.message}</p>
            <Button type="button" variant="outline" onClick={() => window.print()} className="no-print">
              <Printer /> Print / Save as PDF
            </Button>
          </div>
          <ReportCardView report={report} watermarked />
        </div>
      ) : null}
    </div>
  );
}
