import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import type { CloudflareBindings } from "@/lib/cf-types";
import * as schema from "./schema";

export type AppDb = BetterSQLite3Database<typeof schema> & { [k: string]: any };

interface DbGlobal {
  __svLocalDb?: AppDb;
  __svD1Db?: AppDb;
  __svBindings?: CloudflareBindings | null;
}

const g = globalThis as unknown as DbGlobal;

/** Returns Cloudflare bindings when running inside the Worker (OpenNext); null locally. */
export async function getBindings(): Promise<CloudflareBindings | null> {
  if (g.__svBindings !== undefined) return g.__svBindings;
  try {
    const mod = await import("@opennextjs/cloudflare");
    const ctx = mod.getCloudflareContext();
    const env = (ctx?.env ?? null) as CloudflareBindings | null;
    g.__svBindings = env;
    return env;
  } catch {
    g.__svBindings = null;
    return null;
  }
}

/**
 * Returns the application database.
 * - On Cloudflare Workers: the D1 binding `DB`.
 * - Locally (next dev / tests / scripts): a better-sqlite3 file at data/schoolsverse.sqlite.
 */
export async function getDb(): Promise<AppDb> {
  const bindings = await getBindings();
  if (bindings?.DB) {
    if (!g.__svD1Db) {
      const { drizzle } = await import("drizzle-orm/d1");
      g.__svD1Db = drizzle(bindings.DB as any, { schema }) as unknown as AppDb;
    }
    return g.__svD1Db;
  }
  // Inside the Worker there is no filesystem or native better-sqlite3; fail
  // with a clear configuration error instead of trying to open the local DB.
  if (bindings) {
    throw new Error("Cloudflare D1 binding `DB` is not configured for this Worker.");
  }
  return getLocalDb();
}

export async function getLocalDb(): Promise<AppDb> {
  if (g.__svLocalDb) return g.__svLocalDb;
  const { drizzle } = await import("drizzle-orm/better-sqlite3");
  const { openLocalSqlite } = await import("./local");
  const sqlite = openLocalSqlite();
  g.__svLocalDb = drizzle(sqlite, { schema }) as unknown as AppDb;
  return g.__svLocalDb;
}

/** True when running against D1 (production / wrangler). */
export async function isD1(): Promise<boolean> {
  const b = await getBindings();
  return Boolean(b?.DB);
}

export { schema };
