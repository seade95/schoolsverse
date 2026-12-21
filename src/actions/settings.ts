"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { fail, formError, parseWith, succeed, type ActionState } from "@/lib/form";
import { assertPermission, getTenantContext, type TenantContext } from "@/lib/tenant";
import { canAccessPortal, sanitizeRoles } from "@/lib/rbac";
import { brandingSchema, schoolDetailsSchema, slugSchema, supportTicketSchema } from "@/lib/validation";
import { audit } from "@/lib/audit";
import { checkSlugAvailability } from "@/lib/tenant";

async function admin(slug: string): Promise<TenantContext> {
  const ctx = await getTenantContext(slug);
  if (!ctx) throw new Error("School not found.");
  if (!ctx.user || !canAccessPortal(ctx.roles, "admin")) throw new Error("You do not have access to the admin portal.");
  return ctx;
}

export async function updateSchoolSettingsAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const slug = String(fd.get("slug") ?? "");
    const ctx = await admin(slug);
    assertPermission(ctx, "school:update");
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
    const db = await getDb();
    let newSlug = ctx.school.slug;
    const rawSlug = String(fd.get("slug") || ctx.school.slug).trim().toLowerCase();
    if (rawSlug !== ctx.school.slug) {
      const slugParsed = slugSchema.safeParse(rawSlug);
      if (!slugParsed.success) return fail(slugParsed.error.issues[0]?.message ?? "Invalid web address.", { slug: slugParsed.error.issues[0]?.message ?? "Invalid address." });
      const avail = await checkSlugAvailability(rawSlug, ctx.school.id);
      if (!avail.available) return fail(avail.reason ?? "That address is unavailable.", { slug: avail.reason ?? "Unavailable" });
      newSlug = rawSlug;
      await db.insert(s.slugHistory).values({ id: crypto.randomUUID(), schoolId: ctx.school.id, oldSlug: ctx.school.slug });
    }
    await db
      .update(s.schools)
      .set({
        name: d.name,
        slug: newSlug,
        motto: d.motto ?? "",
        address: d.address ?? "",
        city: d.city ?? "",
        state: d.state ?? "",
        phone: d.phone ?? "",
        email: d.email ?? "",
        updatedAt: new Date(),
      })
      .where(eq(s.schools.id, ctx.school.id));
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user!.id, actorRole: ctx.activeRole ?? "", action: "school.settings_updated", metadata: { slugChanged: newSlug !== ctx.school.slug } });
    revalidatePath(`/s/${newSlug}/admin/settings`);
    return succeed("School details saved.", newSlug !== slug ? `/s/${newSlug}/admin/settings` : undefined);
  } catch (err) {
    return formError(err);
  }
}

export async function updateBrandingAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await admin(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "school:update");
    const parsed = parseWith(brandingSchema, {
      primaryColor: fd.get("primaryColor"),
      secondaryColor: fd.get("secondaryColor"),
      accentColor: fd.get("accentColor"),
      tagline: fd.get("tagline") ?? "",
    });
    if (!parsed.ok) return parsed.state;
    const safeUrl = (v: FormDataEntryValue | null) => {
      const s = String(v ?? "").trim();
      return /^(https?:\/\/|\/(?!\/))/.test(s) ? s : "";
    };
    const logoUrl = safeUrl(fd.get("logoUrl"));
    const faviconUrl = safeUrl(fd.get("faviconUrl"));
    const db = await getDb();
    await db
      .update(s.schools)
      .set({
        primaryColor: parsed.data.primaryColor,
        secondaryColor: parsed.data.secondaryColor,
        accentColor: parsed.data.accentColor,
        motto: parsed.data.tagline ?? ctx.school.motto,
        logoUrl: logoUrl || null,
        faviconUrl: faviconUrl || null,
        updatedAt: new Date(),
      })
      .where(eq(s.schools.id, ctx.school.id));
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user!.id, actorRole: ctx.activeRole ?? "", action: "school.branding_updated" });
    revalidatePath(`/s/${ctx.school.slug}`, "layout");
    return succeed("Branding updated across the school website and portals.");
  } catch (err) {
    return formError(err);
  }
}

export async function updateModulesAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await admin(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "settings:manage");
    const db = await getDb();
    const modules: Record<string, boolean> = {};
    for (const key of ["cbt", "library", "inventory", "transport", "hostel", "health", "discipline", "payroll"]) {
      modules[key] = fd.get(`module_${key}`) === "on";
    }
    await db.update(s.schools).set({ modulesJson: modules, updatedAt: new Date() }).where(eq(s.schools.id, ctx.school.id));
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user!.id, actorRole: ctx.activeRole ?? "", action: "school.modules_updated", metadata: modules });
    revalidatePath(`/s/${ctx.school.slug}/admin/settings`);
    return succeed("Module preferences saved.");
  } catch (err) {
    return formError(err);
  }
}

export async function updateMemberRolesAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await admin(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "staff:manage");
    const userId = String(fd.get("userId") ?? "");
    const roles = sanitizeRoles(fd.getAll("roles").map(String)).filter((r) => r !== "super_admin");
    const active = fd.get("isActive") === "on";
    if (!userId || !roles.length) return fail("Select at least one role for the member.");
    const db = await getDb();
    const mem = (await db.select().from(s.memberships).where(and(eq(s.memberships.schoolId, ctx.school.id), eq(s.memberships.userId, userId))).limit(1))[0];
    if (!mem) return fail("Member not found in this school.");
    // The school owner cannot lose their admin role.
    if (ctx.school.ownerUserId === userId && !roles.includes("school_admin")) return fail("The school owner must keep the School Admin role.");
    await db.update(s.memberships).set({ rolesJson: roles, isActive: active, updatedAt: new Date() }).where(eq(s.memberships.id, mem.id));
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user!.id, actorRole: ctx.activeRole ?? "", action: "member.roles_updated", resourceType: "user", resourceId: userId, metadata: { roles, active } });
    revalidatePath(`/s/${ctx.school.slug}/admin/roles`);
    return succeed("Member roles updated.");
  } catch (err) {
    return formError(err);
  }
}

export async function saveSessionAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await admin(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "academics:manage");
    const name = String(fd.get("name") ?? "").trim();
    const start = String(fd.get("startDate") ?? "");
    const end = String(fd.get("endDate") ?? "");
    const makeCurrent = fd.get("isCurrent") === "on";
    if (!/^\d{4}\/\d{4}$/.test(name)) return fail("Session name should look like 2026/2027.", { name: "Use YYYY/YYYY format." });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end) || start >= end) return fail("Enter valid start and end dates.");
    const db = await getDb();
    const dup = (await db.select().from(s.academicSessions).where(and(eq(s.academicSessions.schoolId, ctx.school.id), eq(s.academicSessions.name, name))).limit(1))[0];
    if (dup) return fail("That academic session already exists.");
    if (makeCurrent) await db.update(s.academicSessions).set({ isCurrent: false }).where(eq(s.academicSessions.schoolId, ctx.school.id));
    const sessionId = crypto.randomUUID();
    await db.insert(s.academicSessions).values({ id: sessionId, schoolId: ctx.school.id, name, startDate: start, endDate: end, isCurrent: makeCurrent });
    // Split roughly into three terms.
    const startD = new Date(`${start}T00:00:00Z`).getTime();
    const endD = new Date(`${end}T00:00:00Z`).getTime();
    const third = Math.floor((endD - startD) / 3);
    const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
    const termsToAdd = [
      { name: "First Term", startDate: start, endDate: iso(startD + third - 86400000) },
      { name: "Second Term", startDate: iso(startD + third), endDate: iso(startD + 2 * third - 86400000) },
      { name: "Third Term", startDate: iso(startD + 2 * third), endDate: end },
    ];
    for (let i = 0; i < termsToAdd.length; i++) {
      const t = termsToAdd[i];
      const clash = await db.select({ id: s.terms.id }).from(s.terms).where(and(eq(s.terms.schoolId, ctx.school.id), eq(s.terms.sessionId, sessionId), eq(s.terms.sequence, i + 1))).limit(1);
      if (!clash[0]) await db.insert(s.terms).values({ id: crypto.randomUUID(), schoolId: ctx.school.id, sessionId, name: t.name, sequence: i + 1, startDate: t.startDate, endDate: t.endDate, isCurrent: makeCurrent && i === 0 });
    }
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user!.id, actorRole: ctx.activeRole ?? "", action: "session.created", metadata: { name } });
    revalidatePath(`/s/${ctx.school.slug}/admin/settings`);
    return succeed(`Academic session ${name} created with three terms.`);
  } catch (err) {
    return formError(err);
  }
}

export async function setCurrentTermAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await admin(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "academics:manage");
    const termId = String(fd.get("termId") ?? "");
    const db = await getDb();
    const term = (await db.select().from(s.terms).where(and(eq(s.terms.id, termId), eq(s.terms.schoolId, ctx.school.id))).limit(1))[0];
    if (!term) return fail("Term not found.");
    await db.update(s.terms).set({ isCurrent: false }).where(eq(s.terms.schoolId, ctx.school.id));
    await db.update(s.terms).set({ isCurrent: true }).where(eq(s.terms.id, termId));
    await db.update(s.academicSessions).set({ isCurrent: false }).where(eq(s.academicSessions.schoolId, ctx.school.id));
    await db.update(s.academicSessions).set({ isCurrent: true }).where(eq(s.academicSessions.id, term.sessionId));
    revalidatePath(`/s/${ctx.school.slug}/admin/settings`);
    return succeed(`${term.name} is now the current term.`);
  } catch (err) {
    return formError(err);
  }
}

export async function createSupportTicketAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await admin(String(fd.get("slug") ?? ""));
    const parsed = parseWith(supportTicketSchema, { subject: fd.get("subject"), body: fd.get("body") });
    if (!parsed.ok) return parsed.state;
    const db = await getDb();
    await db.insert(s.supportTickets).values({
      id: crypto.randomUUID(),
      schoolId: ctx.school.id,
      userId: ctx.user!.id,
      subject: parsed.data.subject,
      body: parsed.data.body,
      status: "open",
    });
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user!.id, actorRole: ctx.activeRole ?? "", action: "support.ticket_created" });
    revalidatePath(`/s/${ctx.school.slug}/admin/billing`);
    return succeed("Support request sent. Our team will respond by email.");
  } catch (err) {
    return formError(err);
  }
}