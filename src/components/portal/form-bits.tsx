import * as React from "react";
import { ActionForm, SubmitButton, type ActionFn } from "@/components/action-form";
import type { ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Compact form for table-row actions (status changes, delete, publish…). */
export function InlineAction({
  action,
  fields,
  label,
  variant = "outline",
  size = "sm",
  pendingText,
  className,
}: {
  action: ActionFn;
  fields: Record<string, string>;
  label: React.ReactNode;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  pendingText?: string;
  className?: string;
}) {
  return (
    <ActionForm action={action} className={cn("inline-flex", className)}>
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <SubmitButton size={size} variant={variant} pendingText={pendingText}>
        {label}
      </SubmitButton>
    </ActionForm>
  );
}

export function Hidden({ fields }: { fields: Record<string, string> }) {
  return (
    <>
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
    </>
  );
}
