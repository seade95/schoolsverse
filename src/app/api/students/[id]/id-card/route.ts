import { and, desc, eq } from "drizzle-orm";
import QRCode from "qrcode";
import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { apiError, pdfResponse, resolveApiTenant, safeFilename } from "@/lib/api";
import { getObject } from "@/lib/storage";
import { buildIdCardPdf } from "@/lib/pdf";

export const dynamic = "force-dynamic";

async function verifyCodeFor(schoolId: string, admissionNumber: string): Promise<string> {
  const data = new TextEncoder().encode(`${schoolId}:${admissionNumber}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
  return hex.slice(0, 8);
}

/** Printable student ID card (PDF with photo placeholder, details and verification QR code). */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await resolveApiTenant(req);
  if (!ctx) return apiError(404, "School not found.");
  if (!ctx.user) return apiError(401, "Please sign in to print ID cards.");
  if (!ctx.can("students:read")) return apiError(403, "You do not have permission to print student ID cards.");
  const db = await getDb();
  const schoolId = ctx.school.id;

  const student = (await db.select().from(s.students).where(and(eq(s.students.id, id), eq(s.students.schoolId, schoolId))).limit(1))[0];
  if (!student) return apiError(404, "Student not found.");

  const [armRow, guardianRow, sessionRow] = await Promise.all([
    student.armId
      ? db
          .select({ armName: s.arms.name, className: s.classes.name })
          .from(s.arms)
          .innerJoin(s.classes, eq(s.classes.id, s.arms.classId))
          .where(eq(s.arms.id, student.armId))
          .limit(1)
          .then((r) => r[0])
      : Promise.resolve(undefined),
    db
      .select({ firstName: s.guardians.firstName, lastName: s.guardians.lastName, phone: s.guardians.phone })
      .from(s.studentGuardians)
      .innerJoin(s.guardians, eq(s.guardians.id, s.studentGuardians.guardianId))
      .where(and(eq(s.studentGuardians.studentId, student.id), eq(s.studentGuardians.isPrimary, true)))
      .limit(1)
      .then((r) => r[0]),
    db
      .select()
      .from(s.academicSessions)
      .where(and(eq(s.academicSessions.schoolId, schoolId), eq(s.academicSessions.isCurrent, true)))
      .orderBy(desc(s.academicSessions.startDate))
      .limit(1)
      .then((r) => r[0]),
  ]);

  const verifyCode = await verifyCodeFor(schoolId, student.admissionNumber);
  let origin = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  try {
    const o = req.headers.get("origin");
    if (o) origin = o;
  } catch {
    /* keep env default */
  }
  const qrTarget = `${origin}/s/${ctx.school.slug}/check-result?ref=${encodeURIComponent(student.admissionNumber)}&code=${verifyCode}`;
  let qrPng = new Uint8Array();
  try {
    const dataUrl = await QRCode.toDataURL(qrTarget, { margin: 1, width: 240, errorCorrectionLevel: "M" });
    const base64 = dataUrl.split(",")[1] ?? "";
    qrPng = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  } catch (err) {
    console.error("[id-card] QR generation failed", err);
  }

  let photo: { bytes: Uint8Array; mime: string } | null = null;
  if (student.photoUrl && student.photoUrl.startsWith("schools/")) {
    const obj = await getObject(student.photoUrl);
    if (obj && /^image\/(jpeg|jpg|png)$/.test(obj.contentType)) photo = { bytes: obj.data, mime: obj.contentType };
  }

  const session = sessionRow?.name ?? "Current session";
  const expiresOn = sessionRow?.endDate ?? `${new Date().getFullYear() + 1}-07-31`;

  const bytes = await buildIdCardPdf({
    school: {
      name: ctx.school.name,
      address: ctx.school.address,
      city: ctx.school.city,
      state: ctx.school.state,
      phone: ctx.school.phone,
      primaryColor: ctx.school.primaryColor,
      secondaryColor: ctx.school.secondaryColor,
      motto: ctx.school.motto,
    },
    student: {
      name: `${student.firstName} ${student.lastName}`,
      admissionNumber: student.admissionNumber,
      className: armRow ? `${armRow.className} ${armRow.armName}` : student.level.toUpperCase(),
      level: student.level,
      gender: student.gender,
      dateOfBirth: student.dateOfBirth,
      bloodGroup: student.bloodGroup,
      genotype: student.genotype,
      photoUrl: student.photoUrl,
      status: student.status,
    },
    guardian: guardianRow ? { name: `${guardianRow.firstName} ${guardianRow.lastName}`, phone: guardianRow.phone || "See school office" } : null,
    sessionName: session,
    expiresOn,
    qrPng,
    verifyCode,
    photo,
  });

  return pdfResponse(bytes, safeFilename(`id-card-${student.admissionNumber}.pdf`), "inline");
}
