"use server";

import { and, eq, isNull } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { academicSessions, arms, classes, memberships, schoolLevels, schools, slugHistory, staff, subjects, terms, users } from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { hashPassword } from "@/lib/auth/password";
import { createToken } from "@/lib/tokens";
import { fail, fdValues, parseWith, succeed, type ActionState } from "@/lib/form";
import { admissionPatternSchema, brandingSchema, calendarSchema, schoolDetailsSchema, slugSchema } from "@/lib/validation";
import { checkSlugAvailability } from "@/lib/tenant";
import { LEVELS, isLevelKey } from "@/lib/levels";
import { normalizeSlug } from "@/lib/slug";
import { rateLimit } from "@/lib/kv";
import { audit } from "@/lib/audit";
import { sendEmail, emailLayout, absoluteUrl } from "@/lib/messaging";
import { randomToken, isValidHexColor } from "@/lib/utils";
import { isRole, sanitizeRoles, ROLE_LABELS } from "@/lib/rbac";
import { BRAND } from "@/config/brand";

const INVITE_ROLES = ["teacher", "principal", "vice_principal", "bursar", "registrar", "librarian", "school_admin"] as const;

async function ownedSchool() {
  const session = await getSession();
  if (!session) return null;
  const db = await getDb();
  const rows = await db.select().from(schools).where(and(eq(schools.ownerUserId, session.userId), isNull(schools.deletedAt))).limit(1);
  const school = rows[0];
  if (!school) return null;
  return { session, db, school };
}

function isTempSlug(slug: string) {
  return /^school-[a-z0-9]+$/.test(slug);
}

export async function saveOnboardingStep(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const owned = await ownedSchool();
  if (!owned) return fail("You need to be signed in as a school owner to continue. Please log in again.");
  const { db, school, session } = owned;
  const step = Number(fd.get("step") ?? 0);
  const now = new Date();

  switch (step) {
    case 0: {
      const parsed = parseWith(schoolDetailsSchema, {
        name: fd.get("name"),
        motto: fd.get("motto") ?? "",
        address: fd.get("address") ?? "",
        city: fd.get("city") ?? "",
        state: fd.get("state") ?? "",
        phone: fd.get("phone") ?? "",
        email: fd.get("email") ?? "",
      });
      if (!parsed.ok) return parsed.state;
      const d = parsed.data;
      await db
        .update(schools)
        .set({ name: d.name, motto: d.motto, address: d.address, city: d.city, state: d.state, phone: d.phone, email: d.email, onboardingStep: Math.max(school.onboardingStep, 1), updatedAt: now })
        .where(eq(schools.id, school.id));
      return succeed("School details saved.");
    }
    case 1: {
      const raw = String(fd.get("slug") ?? "");
      const parsed = parseWith(slugSchema, raw);
      if (!parsed.ok) return parsed.state;
      const slug = normalizeSlug(parsed.data);
      const check = await checkSlugAvailability(slug, school.id);
      if (!check.available) return fail(check.reason ?? "That address is not available.", { slug: check.reason ?? "Unavailable" });
      if (school.slug !== slug) {
        if (!isTempSlug(school.slug)) {
          await db.insert(slugHistory).values({ schoolId: school.id, oldSlug: school.slug }).onConflictDoNothing();
        }
        await db.update(schools).set({ slug, onboardingStep: Math.max(school.onboardingStep, 2), updatedAt: now }).where(eq(schools.id, school.id));
      } else {
        await db.update(schools).set({ onboardingStep: Math.max(school.onboardingStep, 2), updatedAt: now }).where(eq(schools.id, school.id));
      }
      return succeed(`Your school address is live: ${slug}.${process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? BRAND.domain}`);
    }
    case 2: {
      const chosen = fdValues(fd, "levels").filter(isLevelKey);
      if (!chosen.length) return fail("Select at least one level your school runs.");
      await db.delete(schoolLevels).where(eq(schoolLevels.schoolId, school.id));
      await db.insert(schoolLevels).values(chosen.map((level) => ({ id: crypto.randomUUID(), schoolId: school.id, level })));
      // Generate classes, arms and subjects once (when the school has none yet).
      const existingClasses = await db.select({ id: classes.id }).from(classes).where(eq(classes.schoolId, school.id)).limit(1);
      if (!existingClasses[0]) {
        let order = 10;
        for (const level of chosen) {
          for (const className of LEVELS[level].classes) {
            const classId = crypto.randomUUID();
            await db.insert(classes).values({ id: classId, schoolId: school.id, level, name: className, sortOrder: order++ });
            await db.insert(arms).values({ id: crypto.randomUUID(), schoolId: school.id, classId, name: "A", capacity: 40 });
          }
          for (const sub of LEVELS[level].subjects) {
            await db.insert(subjects).values({ id: crypto.randomUUID(), schoolId: school.id, level, name: sub.name, code: sub.code, stream: sub.stream ?? "general", isCore: sub.core !== false });
          }
        }
      }
      await db.update(schools).set({ onboardingStep: Math.max(school.onboardingStep, 3), updatedAt: now }).where(eq(schools.id, school.id));
      return succeed("Levels saved. Classes, arms and subjects have been generated for you.");
    }
    case 3: {
      const parsed = parseWith(brandingSchema, {
        primaryColor: fd.get("primaryColor"),
        secondaryColor: fd.get("secondaryColor"),
        accentColor: fd.get("accentColor"),
        tagline: fd.get("tagline") ?? "",
      });
      if (!parsed.ok) return parsed.state;
      const d = parsed.data;
      if (!isValidHexColor(d.primaryColor) || !isValidHexColor(d.secondaryColor) || !isValidHexColor(d.accentColor)) return fail("Please choose valid hex colours.");
      const data = { ...(school.onboardingDataJson ?? {}), tagline: d.tagline };
      await db
        .update(schools)
        .set({ primaryColor: d.primaryColor, secondaryColor: d.secondaryColor, accentColor: d.accentColor, onboardingDataJson: data, onboardingStep: Math.max(school.onboardingStep, 4), updatedAt: now })
        .where(eq(schools.id, school.id));
      return succeed("Branding saved.");
    }
    case 4: {
      const parsed = parseWith(calendarSchema, {
        sessionName: fd.get("sessionName"),
        calendarType: fd.get("calendarType"),
        startDate: fd.get("startDate"),
        endDate: fd.get("endDate"),
      });
      if (!parsed.ok) return parsed.state;
      const d = parsed.data;
      if (d.endDate <= d.startDate) return fail("The session end date must be after the start date.", { endDate: "Must be after the start date." });
      const existing = await db.select({ id: academicSessions.id }).from(academicSessions).where(eq(academicSessions.schoolId, school.id)).limit(1);
      if (!existing[0]) {
        const sessionId = crypto.randomUUID();
        await db.insert(academicSessions).values({ id: sessionId, schoolId: school.id, name: d.sessionName, startDate: d.startDate, endDate: d.endDate, isCurrent: true });
        const start = new Date(`${d.startDate}T00:00:00Z`).getTime();
        const end = new Date(`${d.endDate}T00:00:00Z`).getTime();
        const count = d.calendarType === "terms" ? 3 : 2;
        const names = d.calendarType === "terms" ? ["First Term", "Second Term", "Third Term"] : ["First Semester", "Second Semester"];
        const span = Math.floor((end - start) / count);
        for (let i = 0; i < count; i++) {
          const s = new Date(start + i * span);
          const e = new Date(start + (i + 1) * span - 86400000);
          await db.insert(terms).values({
            id: crypto.randomUUID(),
            schoolId: school.id,
            sessionId,
            name: names[i],
            sequence: i + 1,
            startDate: s.toISOString().slice(0, 10),
            endDate: e.toISOString().slice(0, 10),
            isCurrent: i === 0,
          });
        }
      }
      await db.update(schools).set({ calendarType: d.calendarType, onboardingStep: Math.max(school.onboardingStep, 5), updatedAt: now }).where(eq(schools.id, school.id));
      return succeed("Academic calendar created.");
    }
    case 5: {
      const parsed = parseWith(admissionPatternSchema, { admissionPattern: fd.get("admissionPattern") });
      if (!parsed.ok) return parsed.state;
      const ca1 = Number(fd.get("ca1"));
      const ca2 = Number(fd.get("ca2"));
      const exam = Number(fd.get("exam"));
      if (![ca1, ca2, exam].every((n) => Number.isFinite(n) && n >= 0) || ca1 + ca2 + exam !== 100) {
        return fail("CA 1, CA 2 and Exam weights must add up to exactly 100.");
      }
      await db
        .update(schools)
        .set({ admissionPattern: parsed.data.admissionPattern, weightsJson: { ca1, ca2, exam }, onboardingStep: Math.max(school.onboardingStep, 6), updatedAt: now })
        .where(eq(schools.id, school.id));
      return succeed("Academic settings saved.");
    }
    case 6: {
      const raw = String(fd.get("invites") ?? "").trim();
      if (!raw) {
        await db.update(schools).set({ onboardingStep: Math.max(school.onboardingStep, 7), updatedAt: now }).where(eq(schools.id, school.id));
        return succeed("No staff invited yet â€” you can add staff any time from the admin portal.");
      }
      const rl = await rateLimit(`invite:${school.id}`, 60, 3600);
      if (!rl.ok) return fail("Too many invitations sent in the last hour. Please try again later.");
      const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (lines.length > 40) return fail("You can invite up to 40 staff members at a time.");
      const results: string[] = [];
      const errors: string[] = [];
      for (const line of lines) {
        const [emailRaw, roleRaw, ...nameParts] = line.split(",").map((x) => x.trim());
        const email = (emailRaw ?? "").toLowerCase();
        const role = (roleRaw ?? "teacher").toLowerCase();
        const name = nameParts.join(" ").trim() || email.split("@")[0];
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
          errors.push(`"${line}" â€” invalid email`);
          continue;
        }
        if (!isRole(role) || !(INVITE_ROLES as readonly string[]).includes(role)) {
          errors.push(`"${line}" â€” role must be one of ${INVITE_ROLES.join(", ")}`);
          continue;
        }
        let user = (await db.select().from(users).where(eq(users.email, email)).limit(1))[0];
        const tempPassword = `${randomToken(6)}#${Math.floor(Math.random() * 90 + 10)}`;
        if (!user) {
          const uid = crypto.randomUUID();
          await db.insert(users).values({ id: uid, email, name, passwordHash: await hashPassword(tempPassword) });
          user = (await db.select().from(users).where(eq(users.id, uid)).limit(1))[0];
        }
        const existingMembership = await db.select().from(memberships).where(and(eq(memberships.schoolId, school.id), eq(memberships.userId, user.id))).limit(1);
        if (existingMembership[0]) {
          const roles = sanitizeRoles([...(existingMembership[0].rolesJson ?? []), role]);
          await db.update(memberships).set({ rolesJson: roles, isActive: true }).where(eq(memberships.id, existingMembership[0].id));
        } else {
          await db.insert(memberships).values({ id: crypto.randomUUID(), schoolId: school.id, userId: user.id, rolesJson: [role], isActive: true });
        }
        const existingStaff = await db.select({ id: staff.id }).from(staff).where(and(eq(staff.schoolId, school.id), eq(staff.userId, user.id))).limit(1);
        if (!existingStaff[0]) {
          const [first, ...rest] = name.split(" ");
          await db.insert(staff).values({
            id: crypto.randomUUID(),
            schoolId: school.id,
            userId: user.id,
            staffNumber: `STF/${String(Math.floor(Math.random() * 9000) + 1000)}`,
            firstName: first || name,
            lastName: rest.join(" ") || "-",
            email,
            jobTitle: ROLE_LABELS[role],
            status: "active",
            hireDate: now.toISOString().slice(0, 10),
          });
        }
        const { token } = await createToken(user.id, "password_reset", { schoolId: school.id, ttlSeconds: 7 * 86400 });
        const url = absoluteUrl(`/reset-password?token=${token}`);
        if (user.emailVerifiedAt) {
          await sendEmail({
            to: email,
            subject: `You've been invited to ${school.name} on ${BRAND.name}`,
            html: emailLayout(`Welcome to ${school.name}`, `<p>Hi ${name},</p><p>You have been added as <strong>${ROLE_LABELS[role]}</strong>. Set your password to activate your account.</p>`, { label: "Set your password", url }),
          });
        }
        results.push(email);
      }
      if (!results.length) return fail(`No invitations were sent. ${errors.join("; ")}`);
      await db.update(schools).set({ onboardingStep: Math.max(school.onboardingStep, 7), updatedAt: now }).where(eq(schools.id, school.id));
      return succeed(`Invited ${results.length} staff member(s).${errors.length ? ` Skipped: ${errors.join("; ")}` : ""}`);
    }
    case 7: {
      const blocked: string[] = [];
      if (isTempSlug(school.slug)) blocked.push("choose a school address");
      const lv = await db.select({ id: schoolLevels.id }).from(schoolLevels).where(eq(schoolLevels.schoolId, school.id)).limit(1);
      if (!lv[0]) blocked.push("select your levels");
      const ses = await db.select({ id: academicSessions.id }).from(academicSessions).where(eq(academicSessions.schoolId, school.id)).limit(1);
      if (!ses[0]) blocked.push("create an academic calendar");
      if (blocked.length) return fail(`Before going live, please ${blocked.join(", ")}.`);
      await db.update(schools).set({ status: "active", onboardingStep: 8, updatedAt: now }).where(eq(schools.id, school.id));
      await audit({ schoolId: school.id, actorUserId: session.userId, actorRole: "school_admin", action: "school.go_live", resourceType: "school", resourceId: school.id });
      return succeed("Your school is live! Welcome to Schoolsverse.", `/s/${school.slug}/admin`);
    }
    default:
      return fail("Unknown onboarding step.");
  }
}

export async function restartOnboarding(): Promise<void> {
  const owned = await ownedSchool();
  if (!owned) redirect("/login");
  await owned.db.update(schools).set({ onboardingStep: 0 }).where(eq(schools.id, owned.school.id));
  redirect("/onboarding");
}

export async function leaveOnboarding(): Promise<void> {
  const owned = await ownedSchool();
  if (!owned) redirect("/login");
  redirect(`/s/${owned.school.slug}/admin`);
}
