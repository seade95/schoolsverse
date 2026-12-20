import type { ZodError, ZodTypeAny, z } from "zod";

export interface ActionState {
  ok: boolean;
  message?: string;
  fieldErrors?: Record<string, string>;
  redirectTo?: string;
  ts?: number;
}

export const idleState: ActionState = { ok: false };

export function fail(message: string, fieldErrors?: Record<string, string>): ActionState {
  return { ok: false, message, fieldErrors, ts: Date.now() };
}

export function succeed(message?: string, redirectTo?: string): ActionState {
  return { ok: true, message, redirectTo, ts: Date.now() };
}

/** Convert FormData to a plain object (first value wins for duplicates). */
export function fdToObject(fd: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of fd.entries()) {
    if (typeof v === "string" && !(k in out)) out[k] = v;
  }
  return out;
}

export function fdValues(fd: FormData, name: string): string[] {
  return fd.getAll(name).filter((v): v is string => typeof v === "string" && v.length > 0);
}

export function zodErrors(err: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.join(".") || "_form";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export type ParseResult<T> = { ok: true; data: T } | { ok: false; state: ActionState };

export function parseWith<S extends ZodTypeAny>(schema: S, input: unknown): ParseResult<z.infer<S>> {
  const res = schema.safeParse(input);
  if (!res.success) {
    const fe = zodErrors(res.error);
    const first = Object.values(fe)[0] ?? "Please check the form and try again.";
    return { ok: false, state: fail(first, fe) };
  }
  return { ok: true, data: res.data };
}

export function formError(err: unknown): ActionState {
  if (err && typeof err === "object" && "digest" in err) {
    // Next.js redirect/notFound control-flow errors must be re-thrown
    const digest = String((err as { digest?: string }).digest ?? "");
    if (digest.startsWith("NEXT_REDIRECT") || digest === "NEXT_NOT_FOUND") throw err;
  }
  const message = err instanceof Error ? err.message : "Something went wrong. Please try again.";
  return fail(message);
}
