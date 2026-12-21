"use server";

import { and, eq, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { applicationEvents, applications, auditLogs, contactMessages, memberships, reportCardPins, students, users } from "@/db/schema";
import { fail, parseWith, succeed, type ActionState } from "@/lib/form";
import { applicationSchema, contactSchema, resultCheckSchema } from "@/lib/validation";
import { rateLimit } from "@/lib/kv";
import { absoluteUrl, emailLayout, notify, sendEmail } from "@/lib/messaging";
import { findPin, loadReportCard, type ReportCardData } from "@/lib/results";
import { getTenantContext } from "@/lib/tenant";
import { randomToken } from "@/lib/utils";
import { levelLabel } from "@/lib/levels";

function clientIp(fd: FormData): string {
  // Server actions do not expose request headers directly; the form passes a best-effort fingerprint.
  return String(fd.get("sv_fp") ?? "").slice(0, 80) || "anon";
}

/* --------------------------------- Admissions --------------------------------- */

export async function submitApplicationAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const slug = String(fd.get("slug") ?? "");
  const ctx = await getTenantContext(slug);
  if (!ctx) return fail("This school could not be found.");
  if (ctx.school.status !== "active") return fail("Admissions are not open at the moment.");
  const db = await getDb();

  const rl = await rateLimit(`apply:${ctx.school.id}:${clientIp(fd)}`, 8, 3600);
  if (!rl.ok) return fail("Too many applications submitted from this device. Please try again later or contact the school office.");

  const parsed = parseWith(applicationSchema, {
    level: fd.get("level"),
    firstName: fd.get("firstName"),
    lastName: fd.get("lastName"),
    otherNames: fd.get("otherNames") ?? "",
    gender: fd.get("gender"),
    dateOfBirth: fd.get("dateOfBirth"),
    parentName: fd.get("parentName"),
    parentEmail: fd.get("parentEmail"),
    parentPhone: fd.get("parentPhone"),
    previousSchool: fd.get("previousSchool") ?? "",
    address: fd.get("address") ?? "",
    medicalNotes: fd.get("medicalNotes") ?? "",
    turnstileToken: fd.get("turnstileToken") ?? "",
  });
  if (!parsed.ok) return parsed.state;
  const d = parsed.data;
  if (!ctx.levels.includes(d.level)) return fail(`${levelLabel(d.level)} is not offered at ${ctx.school.name}.`, { level: "Choose a level offered by the school." });

  const year = new Date().getFullYear();
  let reference = "";
  for (let attempt = 0; attempt < 6; attempt++) {
    const candidate = `APP-${year}-${randomToken(3).toUpperCase()}`;
    const existing = await db.select({ id: applications.id }).from(applications).where(and(eq(applications.schoolId, ctx.school.id), eq(applications.reference, candidate))).limit(1);
    if (!existing[0]) {
      reference = candidate;
      break;
    }
  }
  if (!reference) return fail("Could not generate an application reference. Please try again.");

  const appId = crypto.randomUUID();
  await db.insert(applications).values({
    id: appId,
    schoolId: ctx.school.id,
    reference,
    level: d.level,
    firstName: d.firstName,
    lastName: d.lastName,
    otherNames: d.otherNames ?? "",
    gender: d.gender,
    dateOfBirth: d.dateOfBirth,
    parentName: d.parentName,
    parentEmail: d.parentEmail,
    parentPhone: d.parentPhone,
    previousSchool: d.previousSchool ?? "",
    address: d.address ?? "",
    medicalNotes: d.medicalNotes ?? "",
    documentsJson: [],
    status: "submitted",
  });
  await db.insert(applicationEvents).values({ id: crypto.randomUUID(), schoolId: ctx.school.id, applicationId: appId, status: "submitted", note: "Application received online" });

  const statusUrl = absoluteUrl(`/s/${ctx.school.slug}/apply/status?ref=${reference}`);
  await sendEmail({
    to: d.parentEmail,
    subject: `Application ${reference} received — ${ctx.school.name}`,
    html: emailLayout(
      `Thank you, ${d.parentName}!`,
      `<p>We have received the application for <strong>${d.firstName} ${d.lastName}</strong> into <strong>${levelLabel(d.level)}</strong> at ${ctx.school.name}.</p>
       <p>Your application reference is <strong>${reference}</strong>. Keep it safe — you&rsquo;ll need it to track your child&rsquo;s admission status.</p>
       <p>Our admissions team will review the application and contact you about the next steps (entrance assessment or interview).</p>`,
      { label: "Track application status", url: statusUrl },
    ),
  });

  // Notify the school's admissions team in-app.
  try {
    const admins = await db
      .select({ userId: memberships.userId })
      .from(memberships)
      .where(and(eq(memberships.schoolId, ctx.school.id), eq(memberships.isActive, true)));
    for (const a of admins) {
      const user = await db
        .select({ rolesJson: memberships.rolesJson, email: users.email })
        .from(memberships)
        .innerJoin(users, eq(users.id, memberships.userId))
        .where(and(eq(memberships.schoolId, ctx.school.id), eq(memberships.userId, a.userId)))
        .limit(1);
      if (!user[0]?.rolesJson?.some((r) => ["school_admin", "principal", "registrar", "vice_principal"].includes(r))) continue;
      await notify(db, {
        schoolId: ctx.school.id,
        userId: a.userId,
        title: `New application: ${d.firstName} ${d.lastName} (${levelLabel(d.level)})`,
        body: `Reference ${reference} · Parent: ${d.parentName} (${d.parentPhone})`,
        type: "admission",
        link: `/s/${ctx.school.slug}/admin/admissions`,
      });
    }
  } catch (err) {
    console.error("[apply] notification failed", err);
  }

  return succeed(`Application received! Your reference number is ${reference}.`, `/s/${ctx.school.slug}/apply/status?ref=${reference}&new=1`);
}

/* ---------------------------------- Contact ---------------------------------- */

export async function sendContactAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const slug = String(fd.get("slug") ?? "");
  const ctx = await getTenantContext(slug);
  if (!ctx) return fail("This school could not be found.");
  const rl = await rateLimit(`contact:${ctx.school.id}:${clientIp(fd)}`, 6, 3600);
  if (!rl.ok) return fail("Too many messages sent from this device. Please try again later.");
  const parsed = parseWith(contactSchema, {
    name: fd.get("name"),
    email: fd.get("email"),
    phone: fd.get("phone") ?? "",
    subject: fd.get("subject") ?? "",
    message: fd.get("message"),
    turnstileToken: fd.get("turnstileToken") ?? "",
  });
  if (!parsed.ok) return parsed.state;
  const d = parsed.data;
  const db = await getDb();
  await db.insert(contactMessages).values({
    id: crypto.randomUUID(),
    schoolId: ctx.school.id,
    name: d.name,
    email: d.email,
    phone: d.phone ?? "",
    subject: d.subject || "Website enquiry",
    message: d.message,
  });
  if (ctx.school.email) {
    await sendEmail({
      to: ctx.school.email,
      replyTo: d.email,
      subject: `Website enquiry: ${d.subject || "General enquiry"}`,
      html: emailLayout(
        "New message from your website",
        `<p><strong>${d.name}</strong> (${d.email}${d.phone ? `, ${d.phone}` : ""}) wrote:</p><blockquote>${d.message.replace(/</g, "&lt;").replace(/\n/g, "<br/>")}</blockquote>`,
      ),
    });
  }
  return succeed("Thank you! Your message has been received — the school office will get back to you shortly.");
}

/* ------------------------------- Result checker ------------------------------- */

export type CheckResultState = ActionState & { report?: ReportCardData | null; reference?: string };

export async function checkResultAction(_prev: CheckResultState, fd: FormData): Promise<CheckResultState> {
  const slug = String(fd.get("slug") ?? "");
  const ctx = await getTenantContext(slug);
  if (!ctx) return { ...fail("This school could not be found."), report: null };
  const rl = await rateLimit(`checkresult:${ctx.school.id}:${clientIp(fd)}`, 15, 900);
  if (!rl.ok) return { ...fail("Too many attempts. Please wait a few minutes and try again."), report: null };

  const parsed = parseWith(resultCheckSchema, {
    serial: fd.get("serial"),
    pin: fd.get("pin"),
    admissionNumber: fd.get("admissionNumber"),
  });
  if (!parsed.ok) return { ...parsed.state, report: null };
  const { serial, pin, admissionNumber } = parsed.data;
  const db = await getDb();

  const card = await findPin(db, ctx.school.id, serial, pin);
  if (!card) return { ...fail("Invalid serial number or PIN. Check your scratch card and try again."), report: null };

  const student = (
    await db
      .select()
      .from(students)
      .where(and(eq(students.schoolId, ctx.school.id), sql`upper(${students.admissionNumber}) = ${admissionNumber}`))
      .limit(1)
  )[0];
  if (!student) return { ...fail("No student with that admission number was found in this school."), report: null };

  // A card that has been bound to a student can only be used for that student.
  if (card.usedByStudentId && card.usedByStudentId !== student.id) {
    return { ...fail("This result checker card has already been used for another student."), report: null };
  }

  const report = await loadReportCard(db, ctx.school.id, student.id, card.termId);
  if (!report) {
    return { ...fail("Results for this student have not been published yet. Please check back later or contact the school."), report: null };
  }

  if (!card.usedByStudentId) {
    await db
      .update(reportCardPins)
      .set({ status: "used", usedByStudentId: student.id, usedAt: new Date() })
      .where(and(eq(reportCardPins.id, card.id), eq(reportCardPins.schoolId, ctx.school.id), isNull(reportCardPins.usedByStudentId)));
  }
  await db.insert(auditLogs).values({
    schoolId: ctx.school.id,
    actorUserId: null,
    actorRole: "result_checker",
    action: "result.viewed_with_pin",
    resourceType: "student",
    resourceId: student.id,
    metadataJson: { termId: card.termId, serial: card.serial },
  });

  return { ok: true, message: `Result loaded for ${report.student.name} — ${report.term.name}, ${report.session}.`, report, ts: Date.now() };
}

/* ------------------------------ Unused guard util ------------------------------ */

/** Server-side helper used by the application status page. */
export async function findApplicationByReference(slug: string, reference: string) {
  const ctx = await getTenantContext(slug);
  if (!ctx) return null;
  const db = await getDb();
  const app = (
    await db
      .select()
      .from(applications)
      .where(and(eq(applications.schoolId, ctx.school.id), eq(applications.reference, reference.trim().toUpperCase())))
      .limit(1)
  )[0];
  if (!app) return null;
  const timeline = await db.select().from(applicationEvents).where(eq(applicationEvents.applicationId, app.id)).orderBy(applicationEvents.createdAt);
  const school = ctx.school;
  return { app, timeline, school: { name: school.name, slug: school.slug, phone: school.phone, email: school.email, city: school.city, state: school.state } };
}
