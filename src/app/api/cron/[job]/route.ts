import { and, eq, inArray, isNotNull, lt, lte } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getDb, type AppDb } from "@/db";
import * as s from "@/db/schema";
import { apiError } from "@/lib/api";
import { kvGet, kvPut } from "@/lib/kv";
import { notify } from "@/lib/messaging";
import { formatMoney } from "@/lib/utils";

export const dynamic = "force-dynamic";

function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  const url = new URL(req.url);
  if (secret) {
    const bearer = req.headers.get("authorization") ?? "";
    const header = req.headers.get("x-cron-secret") ?? url.searchParams.get("secret") ?? "";
    return bearer === `Bearer ${secret}` || header === secret;
  }
  // Without a configured secret, only allow calls from local development.
  const host = (req.headers.get("host") ?? "").split(":")[0];
  return process.env.NODE_ENV !== "production" && (host === "localhost" || host === "127.0.0.1");
}

function isoWeekKey(d: Date): string {
  const date = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

/** Flag borrowed books past their due date and notify borrowers (and guardians with accounts). */
async function runLibraryOverdue(db: AppDb): Promise<Record<string, number>> {
  const today = new Date().toISOString().slice(0, 10);
  const rows = await db
    .select({ loan: s.libraryLoans, title: s.libraryBooks.title, firstName: s.students.firstName, lastName: s.students.lastName, userId: s.students.userId, schoolSlug: s.schools.slug })
    .from(s.libraryLoans)
    .innerJoin(s.libraryBooks, eq(s.libraryBooks.id, s.libraryLoans.bookId))
    .innerJoin(s.students, eq(s.students.id, s.libraryLoans.studentId))
    .innerJoin(s.schools, eq(s.schools.id, s.libraryLoans.schoolId))
    .where(and(eq(s.libraryLoans.status, "borrowed"), lt(s.libraryLoans.dueAt, today)))
    .limit(500);
  let marked = 0;
  let notified = 0;
  for (const r of rows) {
    await db.update(s.libraryLoans).set({ status: "overdue" }).where(eq(s.libraryLoans.id, r.loan.id));
    marked++;
    if (r.userId) {
      await notify(db, {
        schoolId: r.loan.schoolId,
        userId: r.userId,
        title: "Library book overdue",
        body: `"${r.title}" was due on ${r.loan.dueAt}. Please return it to the school library as soon as possible.`,
        type: "library",
        link: `/s/${r.schoolSlug}/student/library`,
      });
      notified++;
    }
  }
  return { marked, notified };
}

/** Remind guardians about unpaid / partially paid invoices (at most once per invoice per week). */
async function runFeeReminders(db: AppDb): Promise<Record<string, number>> {
  const today = new Date();
  const horizon = new Date(today.getTime() + 3 * 86400000).toISOString().slice(0, 10);
  const week = isoWeekKey(today);
  const invoices = await db
    .select({ inv: s.invoices })
    .from(s.invoices)
    .where(and(inArray(s.invoices.status, ["unpaid", "partial"]), lte(s.invoices.dueDate, horizon)))
    .limit(500);
  let considered = 0;
  let sent = 0;
  for (const { inv } of invoices) {
    considered++;
    const key = `cron:fee-reminder:${inv.id}:${week}`;
    if (await kvGet(key)) continue;
    const [school, student] = await Promise.all([
      db.select().from(s.schools).where(eq(s.schools.id, inv.schoolId)).limit(1).then((r) => r[0]),
      db.select().from(s.students).where(eq(s.students.id, inv.studentId)).limit(1).then((r) => r[0]),
    ]);
    if (!school || !student) continue;
    const guardianRows = await db
      .select({ g: s.guardians })
      .from(s.studentGuardians)
      .innerJoin(s.guardians, eq(s.guardians.id, s.studentGuardians.guardianId))
      .where(and(eq(s.studentGuardians.studentId, student.id), eq(s.studentGuardians.isPrimary, true)))
      .limit(1);
    const g = guardianRows[0]?.g;
    if (!g?.userId) continue;
    const balance = Math.max(0, inv.total - inv.amountPaid);
    await notify(db, {
      schoolId: school.id,
      userId: g.userId,
      title: `Fee reminder: ${formatMoney(balance, school.currency)} outstanding`,
      body: `Invoice ${inv.reference} for ${student.firstName} ${student.lastName} has a balance of ${formatMoney(balance, school.currency)}, due ${inv.dueDate}. You can pay online from the parent portal.`,
      type: "payment",
      link: `/s/${school.slug}/parent/fees`,
      channel: g.email ? "email" : "in_app",
      email: g.email || undefined,
    });
    await kvPut(key, new Date().toISOString(), 10 * 86400);
    sent++;
  }
  return { considered, sent };
}

/** Housekeeping: purge old read notifications and stale in-progress exam attempts. */
async function runCleanup(db: AppDb): Promise<Record<string, number>> {
  const cutoff = new Date(Date.now() - 90 * 86400000);
  const staleAttempts = new Date(Date.now() - 7 * 86400000);
  const deleted = await db
    .delete(s.notifications)
    .where(and(isNotNull(s.notifications.readAt), lt(s.notifications.createdAt, cutoff)))
    .returning({ id: s.notifications.id });
  const attempts = await db
    .delete(s.examAttempts)
    .where(and(eq(s.examAttempts.status, "in_progress"), lt(s.examAttempts.startedAt, staleAttempts)))
    .returning({ id: s.examAttempts.id });
  return { notificationsDeleted: deleted.length, staleAttemptsDeleted: attempts.length };
}

async function runDaily(db: AppDb) {
  const [fees, library, cleanup] = await Promise.all([runFeeReminders(db), runLibraryOverdue(db), runCleanup(db)]);
  return { fees, library, cleanup };
}

/**
 * Scheduled maintenance endpoint (Cloudflare Cron Trigger → fetch this URL with the CRON_SECRET).
 * Jobs: daily (all), fee-reminders, library-overdue, cleanup.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ job: string }> }) {
  if (!authorized(req)) return apiError(401, "Unauthorized cron request.");
  const { job } = await params;
  const db = await getDb();
  const started = Date.now();
  try {
    let result: Record<string, unknown>;
    if (job === "daily") result = await runDaily(db);
    else if (job === "fee-reminders") result = { fees: await runFeeReminders(db) };
    else if (job === "library-overdue") result = { library: await runLibraryOverdue(db) };
    else if (job === "cleanup") result = { cleanup: await runCleanup(db) };
    else return apiError(404, `Unknown cron job "${job}". Available: daily, fee-reminders, library-overdue, cleanup.`);
    return NextResponse.json({ ok: true, job, durationMs: Date.now() - started, result, ranAt: new Date().toISOString() }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[cron] job failed", job, err);
    return apiError(500, err instanceof Error ? err.message : "Cron job failed.");
  }
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ job: string }> }) {
  return GET(req, ctx);
}
