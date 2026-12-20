import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { verificationTokens } from "@/db/schema";
import { randomToken } from "@/lib/utils";

export type TokenType = "email_verify" | "password_reset" | "invite";

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function createToken(
  userId: string,
  type: TokenType,
  opts: { schoolId?: string | null; payload?: Record<string, unknown>; ttlSeconds?: number } = {},
): Promise<{ token: string; expiresAt: Date }> {
  const db = await getDb();
  const token = randomToken(24);
  const tokenHash = await sha256Hex(token);
  const expiresAt = new Date(Date.now() + (opts.ttlSeconds ?? 3600) * 1000);
  await db.insert(verificationTokens).values({
    userId,
    schoolId: opts.schoolId ?? null,
    type,
    tokenHash,
    payloadJson: opts.payload ?? {},
    expiresAt,
  });
  return { token, expiresAt };
}

/** Find a valid (unused, unexpired) token without consuming it. */
export async function peekToken(token: string, type: TokenType) {
  const db = await getDb();
  const tokenHash = await sha256Hex(token);
  const rows = await db
    .select()
    .from(verificationTokens)
    .where(and(eq(verificationTokens.tokenHash, tokenHash), eq(verificationTokens.type, type), isNull(verificationTokens.usedAt), gt(verificationTokens.expiresAt, new Date())))
    .limit(1);
  return rows[0] ?? null;
}

/** Validate and atomically mark a token as used. Returns the token row or null. */
export async function consumeToken(token: string, type: TokenType) {
  const db = await getDb();
  const tokenHash = await sha256Hex(token);
  const rows = await db
    .update(verificationTokens)
    .set({ usedAt: new Date() })
    .where(and(eq(verificationTokens.tokenHash, tokenHash), eq(verificationTokens.type, type), isNull(verificationTokens.usedAt), gt(verificationTokens.expiresAt, new Date())))
    .returning();
  return rows[0] ?? null;
}

export async function pruneExpiredTokens() {
  const db = await getDb();
  await db.delete(verificationTokens).where(sql`${verificationTokens.expiresAt} < ${Date.now() - 86400000}`);
}

