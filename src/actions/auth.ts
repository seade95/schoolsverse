"use server";

import { and, asc, eq, isNull, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { memberships, plans, schools, sessions, users } from "@/db/schema";
import { createSession, destroyCurrentSession, getSession, revokeAllUserSessions, updateSessionContext } from "@/lib/auth/session";
import { hashPassword, passwordIssues, verifyPassword } from "@/lib/auth/password";
import { generateTotpSecret, totpUri, verifyTotp } from "@/lib/auth/totp";
import { consumeToken, createToken, peekToken } from "@/lib/tokens";
import { fail, parseWith, succeed, type ActionState } from "@/lib/form";
import { forgotPasswordSchema, loginSchema, resetPasswordSchema, signupSchema } from "@/lib/validation";
import { rateLimit } from "@/lib/kv";
import { audit } from "@/lib/audit";
import { sendEmail, emailLayout, absoluteUrl } from "@/lib/messaging";
import { resolvePortal, sanitizeRoles, isRole } from "@/lib/rbac";
import { getTenantContext } from "@/lib/tenant";
import { BRAND } from "@/config/brand";
import { randomToken } from "@/lib/utils";
import { areSignupsEnabled } from "@/lib/platform";

const IS_DEV = process.env.NODE_ENV !== "production";

function safeNext(next: string | undefined | null): string | null {
  if (!next) return null;
  if (!next.startsWith("/") || next.startsWith("//")) return null;
  return next;
}

/* ---------------------------------- Signup ---------------------------------- */

export async function signupAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = parseWith(signupSchema, {
    name: fd.get("name"),
    email: fd.get("email"),
    password: fd.get("password"),
    schoolName: fd.get("schoolName"),
    turnstileToken: fd.get("turnstileToken") ?? "",
  });
  if (!parsed.ok) return parsed.state;
  const { name, email, password, schoolName } = parsed.data;

  const ip = String(fd.get("ip") ?? "");
  const ipLimit = await rateLimit(`signup:${ip || "anon"}`, 10, 3600);
  if (!ipLimit.ok) return fail("Too many sign-up attempts. Please try again later.");

  const db = await getDb();
  if (!(await areSignupsEnabled(db))) {
    return fail("New school signups are temporarily paused. Please try again shortly or contact support.");
  }
  const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (existing[0]) return fail("An account with this email already exists. Try logging in instead.", { email: "Email already registered." });

  const now = new Date();
  const userId = crypto.randomUUID();
  const passwordHash = await hashPassword(password);
  await db.insert(users).values({ id: userId, email, name, passwordHash, emailVerifiedAt: null });

  // Create the school draft with a temporary unique slug until the owner picks one in onboarding.
  const trial = (await db.select().from(plans).where(eq(plans.code, "trial")).limit(1))[0];
  let slug = `school-${randomToken(3).toLowerCase().replace(/[^a-z0-9]/g, "x")}${Math.floor(Math.random() * 90 + 10)}`;
  for (let i = 0; i < 5; i++) {
    const taken = await db.select({ id: schools.id }).from(schools).where(eq(schools.slug, slug)).limit(1);
    if (!taken[0]) break;
    slug = `school-${randomToken(3).toLowerCase().replace(/[^a-z0-9]/g, "x")}${Math.floor(Math.random() * 900 + 100)}`;
  }
  const schoolId = crypto.randomUUID();
  await db.insert(schools).values({
    id: schoolId,
    name: schoolName,
    slug,
    status: "pending",
    ownerUserId: userId,
    planId: trial?.id ?? null,
    planStatus: "trialing",
    trialEndsAt: new Date(now.getTime() + 14 * 86400000),
    onboardingStep: 0,
  });
  await db.insert(memberships).values({ id: crypto.randomUUID(), schoolId, userId, rolesJson: ["school_admin"], isActive: true });

  const { token } = await createToken(userId, "email_verify", { schoolId, ttlSeconds: 86400 });
  const verifyUrl = absoluteUrl(`/verify-email?token=${token}`);
  await sendEmail({
    to: email,
    subject: `Verify your email â€” ${BRAND.name}`,
    html: emailLayout("Welcome to Schoolsverse!", `<p>Hi ${name},</p><p>Your school <strong>${schoolName}</strong> is ready for setup. Please confirm your email address to secure your account.</p>`, { label: "Verify email", url: verifyUrl }),
  });

  await createSession(userId, { schoolId, activeRole: "school_admin" });
  await audit({ schoolId, actorUserId: userId, actorRole: "school_admin", action: "auth.signup", resourceType: "school", resourceId: schoolId });

  return succeed(IS_DEV ? `Account created. (Dev) Verification link: ${verifyUrl}` : "Account created! Let's set up your school.", "/onboarding");
}

/* ---------------------------------- Login ---------------------------------- */

const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;

export async function loginAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = parseWith(loginSchema, {
    email: fd.get("email"),
    password: fd.get("password"),
    turnstileToken: fd.get("turnstileToken") ?? "",
  });
  if (!parsed.ok) return parsed.state;
  const { email, password } = parsed.data;
  const next = safeNext(fd.get("next")?.toString());
  const schoolSlug = fd.get("school")?.toString() || "";
  const portalPref = fd.get("portal")?.toString() || "";

  const rl = await rateLimit(`login:${email}`, 20, 900);
  if (!rl.ok) return fail(`Too many login attempts. Please try again in ${Math.ceil(rl.retryAfterSeconds / 60)} minute(s).`);

  const db = await getDb();
  const user = (await db.select().from(users).where(and(eq(users.email, email), isNull(users.deletedAt))).limit(1))[0];
  if (!user) {
    // Perform a dummy hash to keep timing similar for unknown accounts.
    await verifyPassword(password, "pbkdf2$sha256$100000$00000000000000000000000000000000$0000000000000000000000000000000000000000000000000000000000000000");
    return fail("Invalid email or password.");
  }
  const now = new Date();
  if (user.lockedUntil && user.lockedUntil.getTime() > now.getTime()) {
    const mins = Math.max(1, Math.ceil((user.lockedUntil.getTime() - now.getTime()) / 60000));
    return fail(`Account temporarily locked after too many failed attempts. Try again in ${mins} minute(s).`);
  }
  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    const fails = user.failedLoginCount + 1;
    const lock = fails >= MAX_FAILED_LOGINS;
    await db
      .update(users)
      .set({ failedLoginCount: lock ? 0 : fails, lockedUntil: lock ? new Date(now.getTime() + LOCK_MINUTES * 60000) : null })
      .where(eq(users.id, user.id));
    await audit({ schoolId: null, actorUserId: user.id, action: "auth.login_failed", resourceType: "user", resourceId: user.id, metadata: { fails } });
    if (lock) return fail(`Too many failed attempts. Your account is locked for ${LOCK_MINUTES} minutes.`);
    return fail(`Invalid email or password. ${MAX_FAILED_LOGINS - fails} attempt(s) remaining.`);
  }

  // Resolve the school membership to sign in to.
  const ms = await db
    .select({ membership: memberships, school: schools })
    .from(memberships)
    .innerJoin(schools, eq(schools.id, memberships.schoolId))
    .where(and(eq(memberships.userId, user.id), eq(memberships.isActive, true), isNull(schools.deletedAt)))
    .orderBy(asc(schools.createdAt));

  let chosen = schoolSlug ? ms.find((m) => m.school.slug === schoolSlug) : undefined;
  if (!chosen && ms.length) chosen = ms[0];

  if (!chosen && !user.isSuperAdmin) {
    if (schoolSlug) return fail("This account does not have access to this school. Check the email/password or contact your school administrator.");
    return fail("Your account is not linked to any school yet. Ask your school administrator for an invitation.");
  }

  if (chosen) {
    const roles = sanitizeRoles(chosen.membership.rolesJson);
    if (user.isSuperAdmin && !roles.includes("super_admin")) roles.unshift("super_admin");
    if (!roles.length) return fail("Your account has no active role in this school. Contact your school administrator.");
    if (chosen.school.status === "suspended" && !user.isSuperAdmin) {
      return fail("This school account is currently suspended. Please contact Schoolsverse support.");
    }
    const activeRole = isRole(portalPref) && roles.includes(portalPref) ? portalPref : roles[0];
    await createSession(user.id, { schoolId: chosen.school.id, activeRole });
    await audit({ schoolId: chosen.school.id, actorUserId: user.id, actorRole: activeRole, action: "auth.login", resourceType: "school", resourceId: chosen.school.id });
    const isOwner = chosen.school.ownerUserId === user.id;
    let dest: string;
    if (isOwner && chosen.school.onboardingStep < 8 && !portalPref) dest = "/onboarding";
    else {
      const portal = resolvePortal(roles, activeRole);
      dest = portal ? `/s/${chosen.school.slug}/${portal}` : `/s/${chosen.school.slug}`;
    }
    return succeed("Welcome back!", next ?? dest);
  }

  // Super admin without a school membership â†’ platform console
  await createSession(user.id, { schoolId: null, activeRole: "super_admin" });
  await audit({ schoolId: null, actorUserId: user.id, actorRole: "super_admin", action: "auth.login", resourceType: "platform" });
  return succeed("Welcome back!", next ?? "/platform");
}

/* --------------------------------- Logout --------------------------------- */

export async function logoutAction(): Promise<void> {
  const session = await getSession();
  if (session) {
    await audit({ schoolId: session.schoolId, actorUserId: session.userId, action: "auth.logout" });
  }
  await destroyCurrentSession();
}

/* ------------------------------ Forgot / reset ------------------------------ */

export async function forgotPasswordAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = parseWith(forgotPasswordSchema, { email: fd.get("email") });
  if (!parsed.ok) return parsed.state;
  const { email } = parsed.data;
  const rl = await rateLimit(`forgot:${email}`, 5, 900);
  if (!rl.ok) return fail("Too many reset requests. Please wait a few minutes and try again.");

  const db = await getDb();
  const user = (await db.select().from(users).where(and(eq(users.email, email), isNull(users.deletedAt))).limit(1))[0];
  let devLink: string | undefined;
  if (user) {
    const { token } = await createToken(user.id, "password_reset", { ttlSeconds: 3600 });
    const url = absoluteUrl(`/reset-password?token=${token}`);
    devLink = url;
    await sendEmail({
      to: email,
      subject: `Reset your password â€” ${BRAND.name}`,
      html: emailLayout("Reset your password", `<p>Hi ${user.name},</p><p>We received a request to reset your password. This link expires in 1 hour. If you did not request it, you can safely ignore this email.</p>`, { label: "Choose a new password", url }),
    });
  }
  // Always return the same message so we don't reveal which emails have accounts.
  return succeed(
    IS_DEV && devLink
      ? `If an account exists for ${email}, a reset link is on its way. (Dev link: ${devLink})`
      : `If an account exists for ${email}, a password reset link is on its way. Check your inbox and spam folder.`,
  );
}

export async function resetPasswordAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = parseWith(resetPasswordSchema, { token: fd.get("token"), password: fd.get("password") });
  if (!parsed.ok) return parsed.state;
  const { token, password } = parsed.data;
  const issue = passwordIssues(password);
  if (issue) return fail(issue, { password: issue });

  const db = await getDb();
  const record = await peekToken(token, "password_reset");
  if (!record) return fail("This reset link is invalid or has expired. Please request a new one.");
  const consumed = await consumeToken(token, "password_reset");
  if (!consumed) return fail("This reset link has already been used. Please request a new one.");

  const passwordHash = await hashPassword(password);
  await db.update(users).set({ passwordHash, failedLoginCount: 0, lockedUntil: null }).where(eq(users.id, consumed.userId));
  await revokeAllUserSessions(consumed.userId);
  await audit({ schoolId: consumed.schoolId, actorUserId: consumed.userId, action: "auth.password_reset" });
  return succeed("Your password has been updated. You can now log in with your new password.", "/login?reset=1");
}

/* ------------------------------ Email verification ------------------------------ */

export async function verifyEmailAction(token: string): Promise<{ ok: boolean; message: string }> {
  const db = await getDb();
  const consumed = await consumeToken(token, "email_verify");
  if (!consumed) return { ok: false, message: "This verification link is invalid or has expired. You can request a new one from your portal." };
  const now = new Date();
  await db.update(users).set({ emailVerifiedAt: now }).where(eq(users.id, consumed.userId));
  await audit({ schoolId: consumed.schoolId, actorUserId: consumed.userId, action: "auth.email_verified" });
  return { ok: true, message: "Your email address has been verified. Thank you!" };
}

export async function resendVerificationAction(): Promise<void> {
  const session = await getSession();
  if (!session || session.user.emailVerified) return;
  const { token } = await createToken(session.userId, "email_verify", { schoolId: session.schoolId, ttlSeconds: 86400 });
  const url = absoluteUrl(`/verify-email?token=${token}`);
  await sendEmail({
    to: session.user.email,
    subject: `Verify your email â€” ${BRAND.name}`,
    html: emailLayout("Verify your email", `<p>Hi ${session.user.name},</p><p>Please confirm your email address to secure your account.</p>`, { label: "Verify email", url }),
  });
  console.info(`[verify-email] link for ${session.user.email}: ${url}`);
}

/* ------------------------------- Role switching ------------------------------- */

export async function switchRoleAction(fd: FormData): Promise<void> {
  const session = await getSession();
  if (!session) return;
  const slug = String(fd.get("slug") ?? "");
  const role = String(fd.get("role") ?? "");
  const ctx = await getTenantContext(slug);
  if (!ctx || !isRole(role) || !ctx.roles.includes(role)) return;
  await updateSessionContext(session.id, ctx.school.id, role);
  await audit({ schoolId: ctx.school.id, actorUserId: session.userId, actorRole: role, action: "auth.switch_role", metadata: { role } });
}

/* ---------------------------------- TOTP 2FA ---------------------------------- */

export async function beginTotpSetupAction(): Promise<ActionState & { secret?: string; uri?: string }> {
  const session = await getSession();
  if (!session) return fail("Please log in again.");
  const db = await getDb();
  const secret = generateTotpSecret();
  await db.update(users).set({ totpSecret: secret, totpEnabled: false }).where(eq(users.id, session.userId));
  return { ...succeed("Scan the QR/secret with your authenticator app, then enter the 6-digit code."), secret, uri: totpUri(secret, session.user.email, BRAND.name) };
}

export async function enableTotpAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const session = await getSession();
  if (!session) return fail("Please log in again.");
  const code = String(fd.get("code") ?? "").trim();
  const db = await getDb();
  const user = (await db.select().from(users).where(eq(users.id, session.userId)).limit(1))[0];
  if (!user?.totpSecret) return fail("Start the setup first to generate a secret.");
  if (!(await verifyTotp(user.totpSecret, code))) return fail("That code is not valid. Check your authenticator app and try again.");
  await db.update(users).set({ totpEnabled: true }).where(eq(users.id, user.id));
  await audit({ schoolId: session.schoolId, actorUserId: user.id, action: "auth.totp_enabled" });
  return succeed("Two-factor authentication is now enabled on your account.");
}

export async function disableTotpAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const session = await getSession();
  if (!session) return fail("Please log in again.");
  const password = String(fd.get("password") ?? "");
  const db = await getDb();
  const user = (await db.select().from(users).where(eq(users.id, session.userId)).limit(1))[0];
  if (!user) return fail("Account not found.");
  if (!(await verifyPassword(password, user.passwordHash))) return fail("Your password is incorrect.");
  await db.update(users).set({ totpEnabled: false, totpSecret: null }).where(eq(users.id, user.id));
  await audit({ schoolId: session.schoolId, actorUserId: user.id, action: "auth.totp_disabled" });
  return succeed("Two-factor authentication has been turned off.");
}

export async function updateProfileAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const session = await getSession();
    if (!session) return fail("Please log in again.");
    const name = String(fd.get("name") ?? "").trim();
    const phone = String(fd.get("phone") ?? "").trim();
    if (name.length < 2 || name.length > 80) return fail("Enter your full name (2 to 80 characters).", { name: "Name must be 2 to 80 characters." });
    if (phone && !/^[0-9+()\-\s]{7,20}$/.test(phone)) return fail("Enter a valid phone number.", { phone: "Enter a valid phone number." });
    const db = await getDb();
    await db.update(users).set({ name, phone, updatedAt: new Date() }).where(and(eq(users.id, session.userId), isNull(users.deletedAt)));
    await audit({ schoolId: session.schoolId, actorUserId: session.userId, action: "auth.profile_updated" });
    revalidatePath("/settings/security");
    return succeed("Profile updated.");
  } catch {
    return fail("Could not update your profile. Please try again.");
  }
}

export async function changePasswordAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const session = await getSession();
    if (!session) return fail("Please log in again.");
    const current = String(fd.get("currentPassword") ?? "");
    const next = String(fd.get("newPassword") ?? "");
    const confirm = String(fd.get("confirmPassword") ?? "");
    const db = await getDb();
    const user = (await db.select().from(users).where(eq(users.id, session.userId)).limit(1))[0];
    if (!user) return fail("Account not found.");
    if (!(await verifyPassword(current, user.passwordHash))) return fail("Your current password is incorrect.", { currentPassword: "Incorrect password." });
    const issue = passwordIssues(next);
    if (issue) return fail(issue, { newPassword: issue });
    if (next !== confirm) return fail("The new passwords do not match.", { confirmPassword: "Passwords do not match." });
    if (await verifyPassword(next, user.passwordHash)) return fail("Choose a password you have not used before.", { newPassword: "Must be different from your current password." });
    await db.update(users).set({ passwordHash: await hashPassword(next), updatedAt: new Date() }).where(eq(users.id, user.id));
    // Sign out every other device; keep the current session alive.
    await db.update(sessions).set({ revokedAt: new Date() }).where(and(eq(sessions.userId, user.id), ne(sessions.id, session.id), isNull(sessions.revokedAt)));
    await audit({ schoolId: session.schoolId, actorUserId: user.id, action: "auth.password_changed" });
    return succeed("Password changed. Other devices have been signed out.");
  } catch {
    return fail("Could not change your password. Please try again.");
  }
}

