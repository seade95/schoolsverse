"use client";

import * as React from "react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, AlertCircle, CheckCircle2 } from "lucide-react";
import { idleState, type ActionState } from "@/lib/form";
import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type ActionFn = (prev: ActionState, formData: FormData) => Promise<ActionState>;

export function SubmitButton({ children, pendingText, className, ...props }: ButtonProps & { pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} aria-busy={pending} className={className} {...props}>
      {pending ? (
        <>
          <Loader2 className="animate-spin" /> {pendingText ?? "Please wait…"}
        </>
      ) : (
        children
      )}
    </Button>
  );
}

export function ActionForm({
  action,
  children,
  className,
  successMessage,
  resetOnSuccess = false,
  redirectField,
  hideMessage = false,
  id,
}: {
  action: ActionFn;
  children: React.ReactNode;
  className?: string;
  successMessage?: string;
  /** Clear the form inputs after a successful submit. */
  resetOnSuccess?: boolean;
  /** Name of a hidden input (or field in the result message) whose value should be used as the redirect target. */
  redirectField?: string;
  hideMessage?: boolean;
  id?: string;
}) {
  const [state, formAction] = useActionState(action, idleState);
  const router = useRouter();
  const formRef = React.useRef<HTMLFormElement>(null);
  const lastTs = React.useRef<number | undefined>(undefined);

  React.useEffect(() => {
    if (!state.ts || state.ts === lastTs.current) return;
    lastTs.current = state.ts;
    if (state.ok) {
      if (state.message && !hideMessage) toast.success(state.message);
      else if (successMessage && !hideMessage) toast.success(successMessage);
      if (resetOnSuccess) formRef.current?.reset();
      const target = state.redirectTo ?? (redirectField ? state.fieldErrors?.[redirectField] : undefined);
      if (target) {
        // Full navigation guarantees fresh server components (cookies/session/tenant context).
        window.location.assign(target);
      } else {
        router.refresh();
      }
    } else if (state.message) {
      toast.error(state.message);
    }
  }, [state, router, resetOnSuccess, redirectField, successMessage, hideMessage]);

  const errorList = Object.values(state.fieldErrors ?? {}).filter(Boolean);
  return (
    <form ref={formRef} id={id} action={formAction} className={cn("space-y-4", className)} noValidate>
      {!state.ok && state.message && !hideMessage ? (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-sm text-destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">{state.message}</p>
            {errorList.length > 1 ? (
              <ul className="mt-1 list-inside list-disc text-xs">
                {errorList.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
      ) : null}
      {state.ok && state.message && hideMessage ? (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-success/30 bg-success/10 px-3.5 py-3 text-sm text-success">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> {state.message}
        </div>
      ) : null}
      {children}
    </form>
  );
}

/** Standalone confirm form for destructive actions (delete, revoke …). */
export function ConfirmForm({
  action,
  fields,
  children,
  confirmText = "Are you sure? This cannot be undone.",
  className,
}: {
  action: (formData: FormData) => Promise<void>;
  fields: Record<string, string>;
  children: React.ReactNode;
  confirmText?: string;
  className?: string;
}) {
  return (
    <form
      action={action}
      className={cn("inline", className)}
      onSubmit={(e) => {
        if (!window.confirm(confirmText)) e.preventDefault();
      }}
    >
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      {children}
    </form>
  );
}

/** Generic form for a plain server action (not returning ActionState) with a pending state. */
export function PlainSubmit({ children, pendingText, ...props }: ButtonProps & { pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} aria-busy={pending} {...props}>
      {pending ? (
        <>
          <Loader2 className="animate-spin" /> {pendingText ?? "Working…"}
        </>
      ) : (
        children
      )}
    </Button>
  );
}
