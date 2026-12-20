import { getBindings } from "@/db";
import type { KVNamespaceLike } from "@/lib/cf-types";

const mem = new Map<string, { value: string; expiresAt: number }>();
const g = globalThis as unknown as { __svKvMem?: Map<string, { value: string; expiresAt: number }> };
const store = g.__svKvMem ?? (g.__svKvMem = mem);

function memGet(key: string): string | null {
  const hit = store.get(key);
  if (!hit) return null;
  if (hit.expiresAt < Date.now()) {
    store.delete(key);
    return null;
  }
  return hit.value;
}

function memPut(key: string, value: string, ttlSeconds?: number) {
  store.set(key, { value, expiresAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : Number.MAX_SAFE_INTEGER });
  if (store.size > 5000) {
    // prune oldest-ish entries to bound memory
    const first = store.keys().next().value;
    if (first) store.delete(first);
  }
}

async function kv(): Promise<KVNamespaceLike | null> {
  const bindings = await getBindings();
  return bindings?.KV ?? null;
}

export async function kvGet(key: string): Promise<string | null> {
  const ns = await kv();
  if (ns) {
    const v = await ns.get(key, "text");
    return typeof v === "string" ? v : null;
  }
  return memGet(key);
}

export async function kvPut(key: string, value: string, ttlSeconds?: number): Promise<void> {
  const ns = await kv();
  if (ns) {
    await ns.put(key, value, ttlSeconds ? { expirationTtl: Math.max(60, ttlSeconds) } : undefined);
    return;
  }
  memPut(key, value, ttlSeconds);
}

export async function kvDelete(key: string): Promise<void> {
  const ns = await kv();
  if (ns) {
    await ns.delete(key);
    return;
  }
  store.delete(key);
}

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/** Fixed-window rate limiter backed by KV in production and memory locally. */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<RateLimitResult> {
  const bucket = Math.floor(Date.now() / 1000 / windowSeconds);
  const k = `rl:${key}:${bucket}`;
  const current = Number((await kvGet(k)) ?? "0");
  if (current >= limit) {
    return { ok: false, remaining: 0, retryAfterSeconds: windowSeconds - (Math.floor(Date.now() / 1000) % windowSeconds) };
  }
  await kvPut(k, String(current + 1), windowSeconds + 5);
  return { ok: true, remaining: Math.max(0, limit - current - 1), retryAfterSeconds: 0 };
}

export async function resetRateLimitForTests() {
  store.clear();
}
