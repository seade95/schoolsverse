import { cache } from "react";
import { cookies, headers } from "next/headers";
import { and, eq, gt, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { sessions, users } from "@/db/schema";
import { randomToken } from "@/lib/utils";

export const SESSION_COOKIE = "sv_session";
const SESSION_DAYS = 30;

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  phone: string;
  isSuperAdmin: boolean;
  emailVerified: boolean;
  totpEnabled: boolean;
  createdAt: Date;
}

export interface SessionInfo {
  id: string;
  userId: string;
  schoolId: string | null;
  activeRole: string;
  csrfToken: string;
  expiresAt: Date;
  user: AuthUser;
}

export function sessionCookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

/** Create a session row and set the HttpOnly cookie. Only call from a Server Action or Route Handler. */
export async function createSession(userId: string, opts: { schoolId?: string | null; activeRole?: string } = {}) {
  const db = await getDb();
  const hdrs = await headers();
  const id = randomToken(32);
  const csrfToken = randomToken(24);
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 3600 * 1000);
  const ip = hdrs.get("cf-connecting-ip") ?? hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const userAgent = (hdrs.get("user-agent") ?? "").slice(0, 300);
  await db.insert(sessions).values({ id, userId, schoolId: opts.schoolId ?? null, activeRole: opts.activeRole ?? "", csrfToken, ip, userAgent, expiresAt });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, id, sessionCookieOptions(SESSION_DAYS * 24 * 3600));
  await db.update(users).set({ lastLoginAt: new Date(), failedLoginCount: 0, lockedUntil: null }).where(eq(users.id, userId));
  return { id, csrfToken, expiresAt };
}

export async function destroyCurrentSession() {
  const jar = await cookies();
  const sid = jar.get(SESSION_COOKIE)?.value;
  if (sid) {
    const db = await getDb();
    await db.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.id, sid));
  }
  jar.delete(SESSION_COOKIE);
}

export async function revokeAllUserSessions(userId: string) {
  const db = await getDb();
  await db.update(sessions).set({ revokedAt: new Date() }).where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)));
}

export const getSession = cache(async (): Promise<SessionInfo | null> => {
  const jar = await cookies();
  const sid = jar.get(SESSION_COOKIE)?.value;
  if (!sid) return null;
  const db = await getDb();
  const rows = await db
    .select({ session: sessions, user: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, sid), isNull(sessions.revokedAt), gt(sessions.expiresAt, new Date()), isNull(users.deletedAt)))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  const u = row.user;
  const user: AuthUser = {
    id: u.id,
    email: u.email,
    name: u.name,
    phone: u.phone,
    isSuperAdmin: u.isSuperAdmin,
    emailVerified: Boolean(u.emailVerifiedAt),
    totpEnabled: u.totpEnabled,
    createdAt: u.createdAt,
  };
  return {
    id: row.session.id,
    userId: u.id,
    schoolId: row.session.schoolId,
    activeRole: row.session.activeRole,
    csrfToken: row.session.csrfToken,
    expiresAt: row.session.expiresAt,
    user,
  };
});

/** Update which school / role a session is currently acting as. */
export async function updateSessionContext(sessionId: string, schoolId: string | null, activeRole: string) {
  const db = await getDb();
  await db.update(sessions).set({ schoolId, activeRole }).where(eq(sessions.id, sessionId));
}
