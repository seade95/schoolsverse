"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { updateSessionContext } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { fail, fdToObject, parseWith, succeed, type ActionState } from "@/lib/form";
import { isModuleKey, MODULES } from "@/lib/levels";
import { setGlobalFlag, GLOBAL_FLAGS } from "@/lib/platform";
import { planSchema } from "@/lib/validation";

/** Every action in this file is restricted to platform super admins. */
async function requireSuperAdmin() {
  const session = await getSession();
  if (!session) return { session: null, error: fail("Please sign in again.") };
  if (!session.user.isSuperAdmin) return { session: null, error: fail("Only platform super administrators can perform this action.") };
  return { session, error: null };
}

async function logPlatform(session: { userId: string }, action: string, resourceType: string, resourceId: string, metadata: Record<string, unknown> = {}, schoolId: string | null = null) {
  await audit({ schoolId, actorUserId: session.userId, actorRole: "super_admin", action, resourceType, resourceId, metadata });
}

/* ------------------------------- Schools ------------------------------- */

const SCHOOL_STATUSES = ["pending", "active", "suspended"] as const;

export async function setSchoolStatusAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { session, error } = await requireSuperAdmin();
  if (error || !session) return error ?? fail("Not authorised.");
  const schoolId = String(fd.get("schoolId") ?? "");
  const status = String(fd.get("status") ?? "");
  const reason = String(fd.get("reason") ?? "").trim().slice(0, 300);
  if (!SCHOOL_STATUSES.includes(status as (typeof SCHOOL_STATUSES)[number])) return fail("Choose a valid school status.");
  if (status === "suspended" && reason.length < 3) return fail("Give a short reason for suspending the school.", { reason: "Reason is required (min. 3 characters)." });
  const db = await getDb();
  const school = (await db.select().from(s.schools).where(and(eq(s.schools.id, schoolId), isNull(s.schools.deletedAt))).limit(1))[0];
  if (!school) return fail("School not found.");
  await db
    .update(s.schools)
    .set({ status: status as (typeof SCHOOL_STATUSES)[number], suspendedReason: status === "suspended" ? reason : null, updatedAt: new Date() })
    .where(eq(s.schools.id, school.id));
  await logPlatform(session, `platform.school_${status}`, "school", school.id, { previous: school.status, reason: status === "suspended" ? reason : undefined }, school.id);
  revalidatePath("/platform");
  revalidatePath("/platform/schools");
  revalidatePath(`/platform/schools/${school.id}`);
  return succeed(
    status === "suspended" ? `${school.name} has been suspended.` : status === "active" ? `${school.name} is now active.` : `${school.name} marked as pending.`,
  );
}

const PLAN_STATUSES = ["trialing", "active", "past_due", "canceled"] as const;

export async function updateSchoolSubscriptionAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { session, error } = await requireSuperAdmin();
  if (error || !session) return error ?? fail("Not authorised.");
  const schoolId = String(fd.get("schoolId") ?? "");
  const planId = String(fd.get("planId") ?? "");
  const planStatus = String(fd.get("planStatus") ?? "");
  const trialRaw = String(fd.get("trialEndsAt") ?? "").trim();
  const domainRaw = String(fd.get("customDomain") ?? "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  if (!PLAN_STATUSES.includes(planStatus as (typeof PLAN_STATUSES)[number])) return fail("Choose a valid subscription status.");
  if (domainRaw && !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domainRaw)) return fail("Enter a valid custom domain, e.g. portal.myschool.com.", { customDomain: "Invalid domain." });
  let trialEndsAt: Date | null = null;
  if (trialRaw) {
    const d = new Date(trialRaw);
    if (Number.isNaN(d.getTime())) return fail("Enter a valid trial end date.", { trialEndsAt: "Invalid date." });
    trialEndsAt = d;
  }
  const db = await getDb();
  const school = (await db.select().from(s.schools).where(and(eq(s.schools.id, schoolId), isNull(s.schools.deletedAt))).limit(1))[0];
  if (!school) return fail("School not found.");
  if (planId) {
    const plan = (await db.select().from(s.plans).where(eq(s.plans.id, planId)).limit(1))[0];
    if (!plan) return fail("The selected plan no longer exists.");
  }
  if (domainRaw) {
    const clash = await db.select({ id: s.schools.id }).from(s.schools).where(eq(s.schools.customDomain, domainRaw)).limit(1);
    if (clash[0] && clash[0].id !== school.id) return fail("That custom domain is already assigned to another school.", { customDomain: "Domain already in use." });
  }
  await db
    .update(s.schools)
    .set({
      planId: planId || null,
      planStatus: planStatus as (typeof PLAN_STATUSES)[number],
      trialEndsAt: trialEndsAt ?? (planStatus === "trialing" ? school.trialEndsAt : null),
      customDomain: domainRaw || null,
      updatedAt: new Date(),
    })
    .where(eq(s.schools.id, school.id));
  await logPlatform(session, "platform.subscription_updated", "school", school.id, { planId, planStatus, trialEndsAt: trialEndsAt?.toISOString() ?? null, customDomain: domainRaw || null }, school.id);
  revalidatePath("/platform/schools");
  revalidatePath(`/platform/schools/${school.id}`);
  return succeed("Subscription settings saved.");
}

export async function toggleSchoolModuleAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { session, error } = await requireSuperAdmin();
  if (error || !session) return error ?? fail("Not authorised.");
  const schoolId = String(fd.get("schoolId") ?? "");
  const moduleKey = String(fd.get("module") ?? "");
  const enabled = String(fd.get("enabled") ?? "") === "true";
  if (!isModuleKey(moduleKey)) return fail("Unknown module.");
  const db = await getDb();
  const school = (await db.select().from(s.schools).where(eq(s.schools.id, schoolId)).limit(1))[0];
  if (!school) return fail("School not found.");
  const current = { ...(school.modulesJson ?? {}) };
  const defaults = Object.fromEntries(MODULES.map((m) => [m.key, m.defaultEnabled]));
  const next = { ...defaults, ...current, [moduleKey]: enabled };
  await db.update(s.schools).set({ modulesJson: next, updatedAt: new Date() }).where(eq(s.schools.id, school.id));
  await logPlatform(session, "platform.module_toggled", "school", school.id, { module: moduleKey, enabled }, school.id);
  revalidatePath(`/platform/schools/${school.id}`);
  const label = MODULES.find((m) => m.key === moduleKey)?.label ?? moduleKey;
  return succeed(`${label} ${enabled ? "enabled" : "disabled"} for ${school.name}.`);
}

export async function impersonateSchoolAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { session, error } = await requireSuperAdmin();
  if (error || !session) return error ?? fail("Not authorised.");
  const schoolId = String(fd.get("schoolId") ?? "");
  const db = await getDb();
  const school = (await db.select().from(s.schools).where(and(eq(s.schools.id, schoolId), isNull(s.schools.deletedAt))).limit(1))[0];
  if (!school) return fail("School not found.");
  // Platform staff act inside the tenant's admin portal under the super_admin role;
  // every impersonated request is attributed to the platform user in the audit log.
  await updateSessionContext(session.id, school.id, "super_admin");
  await logPlatform(session, "platform.impersonation_started", "school", school.id, { slug: school.slug }, school.id);
  return succeed(`Now viewing ${school.name} as platform staff (audited).`, `/s/${school.slug}/admin`);
}

export async function stopImpersonationAction(_prev: ActionState): Promise<ActionState> {
  const { session, error } = await requireSuperAdmin();
  if (error || !session) return error ?? fail("Not authorised.");
  const previousSchoolId = session.schoolId;
  await updateSessionContext(session.id, null, "super_admin");
  if (previousSchoolId) await logPlatform(session, "platform.impersonation_ended", "school", previousSchoolId, {}, previousSchoolId);
  revalidatePath("/platform");
  return succeed("Returned to the platform console.", "/platform");
}

/* -------------------------------- Plans -------------------------------- */

export async function savePlanAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { session, error } = await requireSuperAdmin();
  if (error || !session) return error ?? fail("Not authorised.");
  const parsed = parseWith(planSchema, fdToObject(fd));
  if (!parsed.ok) return parsed.state;
  const d = parsed.data;
  const features = d.features
    .split(/[\n,]/)
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, 20);
  const db = await getDb();
  const now = new Date();
  if (d.id) {
    const existing = (await db.select().from(s.plans).where(eq(s.plans.id, d.id)).limit(1))[0];
    if (!existing) return fail("Plan not found.");
    if (d.code !== existing.code) {
      const clash = await db.select({ id: s.plans.id }).from(s.plans).where(eq(s.plans.code, d.code)).limit(1);
      if (clash[0] && clash[0].id !== existing.id) return fail("Another plan already uses that code.", { code: "Code already in use." });
    }
    await db
      .update(s.plans)
      .set({
        code: d.code,
        name: d.name,
        description: d.description,
        priceMonthly: d.priceMonthly,
        priceAnnual: d.priceAnnual,
        maxStudents: d.maxStudents,
        featuresJson: features,
        updatedAt: now,
      })
      .where(eq(s.plans.id, existing.id));
    await logPlatform(session, "platform.plan_updated", "plan", existing.id, { code: d.code, priceMonthly: d.priceMonthly });
    revalidatePath("/platform/plans");
    return succeed(`Plan "${d.name}" updated.`);
  }
  const clash = await db.select({ id: s.plans.id }).from(s.plans).where(eq(s.plans.code, d.code)).limit(1);
  if (clash[0]) return fail("A plan with that code already exists.", { code: "Code already in use." });
  const maxRow = await db.select({ max: s.plans.sortOrder }).from(s.plans).orderBy(s.plans.sortOrder).limit(1000);
  const nextOrder = maxRow.reduce((m, r) => Math.max(m, r.max), 0) + 1;
  const id = crypto.randomUUID();
  await db.insert(s.plans).values({
    id,
    code: d.code,
    name: d.name,
    description: d.description,
    priceMonthly: d.priceMonthly,
    priceAnnual: d.priceAnnual,
    maxStudents: d.maxStudents,
    featuresJson: features,
    sortOrder: nextOrder,
    isActive: true,
  });
  await logPlatform(session, "platform.plan_created", "plan", id, { code: d.code, priceMonthly: d.priceMonthly });
  revalidatePath("/platform/plans");
  return succeed(`Plan "${d.name}" created.`);
}

export async function togglePlanActiveAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { session, error } = await requireSuperAdmin();
  if (error || !session) return error ?? fail("Not authorised.");
  const id = String(fd.get("id") ?? "");
  const active = String(fd.get("active") ?? "") === "true";
  const db = await getDb();
  const plan = (await db.select().from(s.plans).where(eq(s.plans.id, id)).limit(1))[0];
  if (!plan) return fail("Plan not found.");
  if (!active) {
    const inUse = await db.select({ id: s.schools.id }).from(s.schools).where(and(eq(s.schools.planId, id), isNull(s.schools.deletedAt))).limit(1);
    if (inUse[0]) return fail("This plan is assigned to at least one school. Move those schools to another plan before hiding it.");
  }
  await db.update(s.plans).set({ isActive: active, updatedAt: new Date() }).where(eq(s.plans.id, id));
  await logPlatform(session, active ? "platform.plan_activated" : "platform.plan_hidden", "plan", id, { code: plan.code });
  revalidatePath("/platform/plans");
  return succeed(active ? `"${plan.name}" is now visible to schools.` : `"${plan.name}" hidden from schools.`);
}

/* ------------------------ Platform invoices ------------------------ */

const INVOICE_STATUSES = ["unpaid", "paid", "failed", "void"] as const;

export async function generatePlatformInvoiceAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { session, error } = await requireSuperAdmin();
  if (error || !session) return error ?? fail("Not authorised.");
  const schoolId = String(fd.get("schoolId") ?? "");
  const periodStart = String(fd.get("periodStart") ?? "").trim();
  const periodEnd = String(fd.get("periodEnd") ?? "").trim();
  const amountRaw = String(fd.get("amount") ?? "").trim();
  const amount = Number(amountRaw);
  if (!schoolId) return fail("Choose a school.", { schoolId: "Required." });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(periodStart) || !/^\d{4}-\d{2}-\d{2}$/.test(periodEnd)) return fail("Choose a valid billing period.", { periodStart: "Use a valid start date." });
  if (periodEnd <= periodStart) return fail("The billing period must end after it starts.", { periodEnd: "Must be after the start date." });
  if (!Number.isFinite(amount) || amount < 0 || amount > 100_000_000) return fail("Enter a valid amount in naira.", { amount: "Enter 0 or more." });
  const db = await getDb();
  const school = (await db.select().from(s.schools).where(and(eq(s.schools.id, schoolId), isNull(s.schools.deletedAt))).limit(1))[0];
  if (!school) return fail("School not found.");
  let planCode = String(fd.get("planCode") ?? "").trim();
  if (!planCode && school.planId) {
    const plan = (await db.select().from(s.plans).where(eq(s.plans.id, school.planId)).limit(1))[0];
    planCode = plan?.code ?? "custom";
  }
  planCode = planCode || "custom";
  const id = crypto.randomUUID();
  await db.insert(s.platformInvoices).values({
    id,
    schoolId: school.id,
    planCode,
    amount: Math.round(amount),
    currency: school.currency || "NGN",
    status: "unpaid",
    periodStart,
    periodEnd,
  });
  await logPlatform(session, "platform.invoice_created", "platform_invoice", id, { schoolId: school.id, amount: Math.round(amount), planCode }, school.id);
  revalidatePath("/platform/invoices");
  revalidatePath(`/platform/schools/${school.id}`);
  return succeed(`Invoice for ${school.name} created.`);
}

export async function updatePlatformInvoiceStatusAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { session, error } = await requireSuperAdmin();
  if (error || !session) return error ?? fail("Not authorised.");
  const id = String(fd.get("id") ?? "");
  const status = String(fd.get("status") ?? "");
  const paymentRef = String(fd.get("paymentRef") ?? "").trim().slice(0, 120);
  if (!INVOICE_STATUSES.includes(status as (typeof INVOICE_STATUSES)[number])) return fail("Invalid invoice status.");
  const db = await getDb();
  const inv = (await db.select().from(s.platformInvoices).where(eq(s.platformInvoices.id, id)).limit(1))[0];
  if (!inv) return fail("Invoice not found.");
  await db
    .update(s.platformInvoices)
    .set({
      status: status as (typeof INVOICE_STATUSES)[number],
      paidAt: status === "paid" ? inv.paidAt ?? new Date() : null,
      paymentRef: paymentRef || inv.paymentRef,
    })
    .where(eq(s.platformInvoices.id, id));
  await logPlatform(session, "platform.invoice_status_changed", "platform_invoice", id, { from: inv.status, to: status, paymentRef: paymentRef || undefined }, inv.schoolId);
  revalidatePath("/platform/invoices");
  revalidatePath("/platform");
  return succeed(`Invoice marked as ${status}.`);
}

/* ---------------------------- Support tickets ---------------------------- */

const TICKET_STATUSES = ["open", "in_progress", "resolved"] as const;

export async function updateTicketStatusAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { session, error } = await requireSuperAdmin();
  if (error || !session) return error ?? fail("Not authorised.");
  const id = String(fd.get("id") ?? "");
  const status = String(fd.get("status") ?? "");
  if (!TICKET_STATUSES.includes(status as (typeof TICKET_STATUSES)[number])) return fail("Invalid ticket status.");
  const db = await getDb();
  const ticket = (await db.select().from(s.supportTickets).where(eq(s.supportTickets.id, id)).limit(1))[0];
  if (!ticket) return fail("Ticket not found.");
  await db.update(s.supportTickets).set({ status: status as (typeof TICKET_STATUSES)[number], updatedAt: new Date() }).where(eq(s.supportTickets.id, id));
  await logPlatform(session, "platform.ticket_status_changed", "support_ticket", id, { from: ticket.status, to: status }, ticket.schoolId);
  revalidatePath("/platform/support");
  revalidatePath("/platform");
  return succeed(`Ticket marked as ${status.replace("_", " ")}.`);
}

/* ---------------------- Announcements & global flags ---------------------- */

export async function saveSystemAnnouncementAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { session, error } = await requireSuperAdmin();
  if (error || !session) return error ?? fail("Not authorised.");
  const message = String(fd.get("message") ?? "").trim();
  const linkLabel = String(fd.get("linkLabel") ?? "").trim();
  const linkUrl = String(fd.get("linkUrl") ?? "").trim();
  const tone = String(fd.get("tone") ?? "info");
  const active = String(fd.get("active") ?? "") === "true";
  if (active && message.length < 5) return fail("Write a message of at least 5 characters before publishing.", { message: "Message is too short." });
  if (message.length > 280) return fail("Keep the announcement under 280 characters.", { message: "Too long." });
  if (linkUrl && !(/^\/[^/]/.test(linkUrl) || /^https?:\/\//.test(linkUrl))) return fail("The link must be a site path (e.g. /pricing) or a full https:// URL.", { linkUrl: "Invalid link." });
  if (linkUrl && !linkLabel) return fail("Add link text for the button.", { linkLabel: "Required when a link is set." });
  if (!["info", "warning", "success"].includes(tone)) return fail("Choose a valid style.");
  const db = await getDb();
  await setGlobalFlag(db, GLOBAL_FLAGS.announcement, active, { message, linkLabel, linkUrl, tone });
  await logPlatform(session, "platform.announcement_saved", "feature_flag", GLOBAL_FLAGS.announcement, { active, messageLength: message.length, tone });
  revalidatePath("/platform/announcements");
  revalidatePath("/");
  return succeed(active ? "Announcement published across the platform." : "Announcement saved as inactive.");
}

export async function setSignupsEnabledAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { session, error } = await requireSuperAdmin();
  if (error || !session) return error ?? fail("Not authorised.");
  const enabled = String(fd.get("enabled") ?? "") === "true";
  const db = await getDb();
  await setGlobalFlag(db, GLOBAL_FLAGS.signupsEnabled, enabled, {});
  await logPlatform(session, "platform.signups_toggled", "feature_flag", GLOBAL_FLAGS.signupsEnabled, { enabled });
  revalidatePath("/platform/announcements");
  revalidatePath("/signup");
  return succeed(enabled ? "New school signups are open." : "New school signups are paused.");
}
