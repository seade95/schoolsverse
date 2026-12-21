import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";

export const dynamic = "force-dynamic";

/** Liveness + database readiness probe used by uptime monitors and deploy verification. */
export async function GET() {
  const started = Date.now();
  let dbOk = false;
  let dbError: string | undefined;
  try {
    const db = await getDb();
    await db.run(sql`select 1`);
    dbOk = true;
  } catch (err) {
    dbError = err instanceof Error ? err.message : "Database check failed";
  }
  const body = {
    ok: dbOk,
    service: "schoolsverse",
    version: process.env.NEXT_PUBLIC_APP_VERSION ?? "1.0.0",
    time: new Date().toISOString(),
    latencyMs: Date.now() - started,
    db: dbOk ? "ok" : "error",
    ...(dbError && process.env.NODE_ENV !== "production" ? { dbError } : {}),
  };
  return NextResponse.json(body, { status: dbOk ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
