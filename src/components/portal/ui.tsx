import * as React from "react";
import { cn } from "@/lib/utils";

export function Panel({
  title,
  description,
  actions,
  className,
  children,
}: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("sv-card overflow-hidden", className)}>
      {title || actions ? (
        <div className="flex flex-col gap-3 border-b px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            {title ? <h2 className="text-sm font-extrabold tracking-tight sm:text-base">{title}</h2> : null}
            {description ? <p className="mt-0.5 text-xs text-muted-foreground">{description}</p> : null}
          </div>
          {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function TableWrap({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("overflow-x-auto", className)}>{children}</div>;
}

export function Table({ children, className }: { children: React.ReactNode; className?: string }) {
  return <table className={cn("w-full min-w-[640px] text-left text-sm", className)}>{children}</table>;
}

export function Th({ children, className }: { children?: React.ReactNode; className?: string }) {
  return <th className={cn("whitespace-nowrap border-b bg-muted/50 px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground", className)}>{children}</th>;
}

export function Td({ children, className, colSpan }: { children?: React.ReactNode; className?: string; colSpan?: number }) {
  return (
    <td colSpan={colSpan} className={cn("border-b px-4 py-3 align-middle", className)}>
      {children}
    </td>
  );
}

export function Tr({ children, className }: { children: React.ReactNode; className?: string }) {
  return <tr className={cn("last:[&>td]:border-b-0 hover:bg-muted/25", className)}>{children}</tr>;
}

export function EmptyRow({ colSpan, children }: { colSpan: number; children: React.ReactNode }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-10 text-center text-sm text-muted-foreground">
        {children}
      </td>
    </tr>
  );
}

const TONES: Record<string, string> = {
  green: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  amber: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  red: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
  blue: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  violet: "bg-violet-500/10 text-violet-700 dark:text-violet-300",
  slate: "bg-slate-500/10 text-slate-600 dark:text-slate-300",
  brand: "bg-[hsl(var(--brand)/0.12)] text-[hsl(var(--brand))]",
};

export function Pill({ children, tone = "slate", className }: { children: React.ReactNode; tone?: keyof typeof TONES | string; className?: string }) {
  return <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize", TONES[tone] ?? TONES.slate, className)}>{children}</span>;
}

export function statusTone(status: string): string {
  const s = status.toLowerCase();
  if (["active", "paid", "published", "approved", "present", "success", "completed", "accepted", "enrolled", "returned", "submitted", "graded", "open", "resolved"].includes(s)) return "green";
  if (["pending", "draft", "trialing", "partial", "late", "scheduled", "screening", "waitlisted", "issued", "unpaid", "past_due", "in_progress", "ongoing"].includes(s)) return "amber";
  if (["suspended", "rejected", "absent", "failed", "overdue", "canceled", "withheld", "closed", "inactive", "revoked", "expired", "high", "critical"].includes(s)) return "red";
  if (["interview_scheduled", "submitted", "sent", "new", "upcoming", "info"].includes(s)) return "blue";
  return "slate";
}

export function pretty(s: string | null | undefined) {
  if (!s) return "—";
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function FieldGrid({ children, cols = 2, className }: { children: React.ReactNode; cols?: 1 | 2 | 3 | 4; className?: string }) {
  return <div className={cn("grid gap-4", cols === 2 ? "sm:grid-cols-2" : cols === 3 ? "sm:grid-cols-2 lg:grid-cols-3" : cols === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : "", className)}>{children}</div>;
}

/** Collapsible "add" panel so create forms don't crowd list pages. */
export function Collapsible({
  summary,
  children,
  open = false,
  tone = "brand",
}: {
  summary: React.ReactNode;
  children: React.ReactNode;
  open?: boolean;
  tone?: "brand" | "plain";
}) {
  return (
    <details open={open} className="group sv-card overflow-hidden">
      <summary
        className={cn(
          "flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5 text-sm font-bold",
          tone === "brand" ? "text-[hsl(var(--brand))]" : "",
        )}
      >
        {summary}
        <span className="text-xs font-semibold text-muted-foreground transition-transform group-open:rotate-180">▾</span>
      </summary>
      <div className="border-t p-5">{children}</div>
    </details>
  );
}

export function InlineStat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="rounded-2xl border bg-card px-4 py-3">
      <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-extrabold tracking-tight">{value}</p>
      {hint ? <p className="mt-0.5 text-[11px] text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
