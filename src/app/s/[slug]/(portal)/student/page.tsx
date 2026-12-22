import Link from "next/link";
import { and, asc, desc, eq, gte, inArray, isNull, or, sql } from "drizzle-orm";
import { ArrowRight, Award, BookOpen, ClipboardList, Clock, Megaphone, MonitorCheck } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { currentStudent } from "@/lib/portal-data";
import { activeTerm } from "@/lib/school-queries";
import { PageHeader, StatCard } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Panel, Pill, Table, TableWrap, Td, Th, Tr } from "@/components/portal/ui";
import { formatDateTime, formatTimeAgo } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function StudentHome({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, "student");
  const db = await getDb();
  const schoolId = ctx.school.id;
  const student = await currentStudent(ctx);
  const base = `/s/${slug}/student`;

  if (!student) {
    return (
      <div className="space-y-6">
        <PageHeader title="Student portal" description="Your learning dashboard" />
        <Panel>
          <div className="px-5 py-12 text-center">
            <p className="text-base font-bold">Your student profile is not linked yet</p>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">Ask the school office to connect your login to your student record. Once linked, your timetable, results, assignments and exams will appear here.</p>
          </div>
        </Panel>
      </div>
    );
  }

  const term = await activeTerm(db, schoolId);
  const now = new Date();
  const jsDay = now.getDay();
  const todayDow = jsDay === 0 || jsDay === 6 ? 0 : jsDay;

  const [armRow, assignments, submissions, exams, attempts, events, announcements, remarks, termAgg, todaySlots] = await Promise.all([
    student.armId
      ? db
          .select({ armName: s.arms.name, className: s.classes.name, formTeacherFirst: s.staff.firstName, formTeacherLast: s.staff.lastName })
          .from(s.arms)
          .innerJoin(s.classes, eq(s.classes.id, s.arms.classId))
          .leftJoin(s.staff, eq(s.staff.id, s.arms.formTeacherId))
          .where(eq(s.arms.id, student.armId))
          .limit(1)
          .then((r) => r[0] ?? null)
      : Promise.resolve(null),
    student.armId
      ? db
          .select({ a: s.assignments, subjectName: s.subjects.name })
          .from(s.assignments)
          .innerJoin(s.subjects, eq(s.subjects.id, s.assignments.subjectId))
          .where(and(eq(s.assignments.schoolId, schoolId), eq(s.assignments.armId, student.armId)))
          .orderBy(desc(s.assignments.createdAt))
          .limit(12)
      : Promise.resolve([]),
    db
      .select()
      .from(s.assignmentSubmissions)
      .where(and(eq(s.assignmentSubmissions.schoolId, schoolId), eq(s.assignmentSubmissions.studentId, student.id)))
      .orderBy(desc(s.assignmentSubmissions.submittedAt))
      .limit(50),
    student.armId
      ? db
          .select({ e: s.exams, subjectName: s.subjects.name })
          .from(s.exams)
          .innerJoin(s.subjects, eq(s.subjects.id, s.exams.subjectId))
          .where(and(eq(s.exams.schoolId, schoolId), eq(s.exams.armId, student.armId), eq(s.exams.status, "published")))
          .orderBy(desc(s.exams.createdAt))
          .limit(10)
      : Promise.resolve([]),
    db
      .select()
      .from(s.examAttempts)
      .where(and(eq(s.examAttempts.schoolId, schoolId), eq(s.examAttempts.studentId, student.id)))
      .orderBy(desc(s.examAttempts.submittedAt))
      .limit(50),
    db
      .select()
      .from(s.events)
      .where(and(eq(s.events.schoolId, schoolId), gte(s.events.startsAt, now), inArray(s.events.audience, ["all", "students"])))
      .orderBy(asc(s.events.startsAt))
      .limit(4),
    db
      .select()
      .from(s.announcements)
      .where(
        and(
          eq(s.announcements.schoolId, schoolId),
          or(isNull(s.announcements.armId), student.armId ? eq(s.announcements.armId, student.armId) : isNull(s.announcements.armId)),
        ),
      )
      .orderBy(desc(s.announcements.pinned), desc(s.announcements.publishedAt))
      .limit(4),
    db
      .select({ r: s.resultRemarks, termName: s.terms.name, sessionName: s.academicSessions.name })
      .from(s.resultRemarks)
      .innerJoin(s.terms, eq(s.terms.id, s.resultRemarks.termId))
      .innerJoin(s.academicSessions, eq(s.academicSessions.id, s.terms.sessionId))
      .where(and(eq(s.resultRemarks.schoolId, schoolId), eq(s.resultRemarks.studentId, student.id), eq(s.resultRemarks.status, "published")))
      .orderBy(desc(s.terms.startDate))
      .limit(6),
    student.armId
      ? db
          .select({ avg: sql<number>`coalesce(round(avg(${s.assessments.total}), 1), 0)`, n: sql<number>`count(*)` })
          .from(s.assessments)
          .where(and(eq(s.assessments.schoolId, schoolId), eq(s.assessments.studentId, student.id), term ? eq(s.assessments.termId, term.id) : sql`1=1`))
      : Promise.resolve([{ avg: 0, n: 0 }]),
    student.armId && todayDow
      ? db
          .select({ slot: s.timetableSlots, subjectName: s.subjects.name, teacherFirst: s.staff.firstName, teacherLast: s.staff.lastName })
          .from(s.timetableSlots)
          .innerJoin(s.subjects, eq(s.subjects.id, s.timetableSlots.subjectId))
          .leftJoin(s.staff, eq(s.staff.id, s.timetableSlots.teacherId))
          .where(and(eq(s.timetableSlots.schoolId, schoolId), eq(s.timetableSlots.armId, student.armId), eq(s.timetableSlots.dayOfWeek, todayDow)))
          .orderBy(asc(s.timetableSlots.startTime))
      : Promise.resolve([]),
  ]);

  const subMap = new Map(submissions.map((x) => [x.assignmentId, x]));
  const pendingAssignments = assignments.filter(({ a }) => {
    const sub = subMap.get(a.id);
    return !sub && new Date(a.dueAt).getTime() >= Date.now() - 86400000;
  });
  const attemptMap = new Map(attempts.map((a) => [a.examId, a]));
  const openExams = exams.filter(({ e }) => { const a = attemptMap.get(e.id); return !a || a.status === "in_progress"; });
  const avg = Number(termAgg[0]?.avg ?? 0);
  const subjectCount = Number(termAgg[0]?.n ?? 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Hi, ${student.firstName} 👋`}
        description={`${student.admissionNumber} · ${armRow ? `${armRow.className} ${armRow.armName}` : "No class arm"} · ${term ? term.label : "No active term"}`}
        actions={
          <>
            <Button asChild variant="outline" size="sm"><Link href={`${base}/timetable`}><Clock /> Timetable</Link></Button>
            <Button asChild variant="brand" size="sm"><Link href={`${base}/assignments`}><ClipboardList /> Assignments {pendingAssignments.length ? `(${pendingAssignments.length})` : ""}</Link></Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Assignments due" value={pendingAssignments.length} icon={<ClipboardList className="h-4 w-4" />} hint="Not yet submitted" />
        <StatCard label="Open CBT exams" value={openExams.length} icon={<MonitorCheck className="h-4 w-4" />} hint="Available now" />
        <StatCard label="Term average" value={subjectCount ? `${avg}%` : "—"} icon={<Award className="h-4 w-4" />} hint={`${subjectCount} subject${subjectCount === 1 ? "" : "s"} scored${term ? ` in ${term.name}` : ""}`} />
        <StatCard label="Published report cards" value={remarks.length} icon={<BookOpen className="h-4 w-4" />} hint={remarks[0] ? `Latest: ${remarks[0].sessionName} ${remarks[0].termName}` : "None yet"} />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel title="Today's lessons" description={todayDow ? ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"][todayDow] : "It's the weekend"} className="xl:col-span-2">
          {todayDow === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">No lessons today. Rest well and prepare for the week ahead.</p>
          ) : todaySlots.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">No lessons scheduled for today.</p>
          ) : (
            <TableWrap>
              <Table>
                <thead><tr><Th>Time</Th><Th>Subject</Th><Th>Teacher</Th><Th>Room</Th></tr></thead>
                <tbody>
                  {todaySlots.map(({ slot, subjectName, teacherFirst, teacherLast }) => (
                    <Tr key={slot.id}>
                      <Td className="font-mono text-xs font-semibold">{slot.startTime}–{slot.endTime}</Td>
                      <Td className="font-semibold">{subjectName}</Td>
                      <Td>{teacherFirst ? `${teacherLast ?? ""} ${teacherFirst}` : "—"}</Td>
                      <Td>{slot.room || "—"}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </TableWrap>
          )}
        </Panel>

        <Panel title="Upcoming events" description="School calendar">
          {events.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">No upcoming events.</p>
          ) : (
            <ul className="divide-y">
              {events.map((e) => (
                <li key={e.id} className="px-5 py-3">
                  <p className="text-sm font-semibold">{e.title}</p>
                  <p className="text-xs text-muted-foreground">{formatDateTime(e.startsAt)}{e.location ? ` · ${e.location}` : ""}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Assignments to do" description="Newest first">
          {pendingAssignments.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">You are all caught up — no pending assignments.</p>
          ) : (
            <ul className="divide-y">
              {pendingAssignments.slice(0, 5).map(({ a, subjectName }) => {
                const overdue = new Date(a.dueAt).getTime() < Date.now();
                return (
                  <li key={a.id} className="flex items-start justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">{a.title}</p>
                      <p className="text-xs text-muted-foreground">{subjectName} · due {formatDateTime(a.dueAt)} · {a.maxScore} marks</p>
                    </div>
                    <Pill tone={overdue ? "red" : "amber"}>{overdue ? "Overdue" : "Due"}</Pill>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="border-t px-5 py-3">
            <Link href={`${base}/assignments`} className="inline-flex items-center gap-1 text-xs font-bold text-[rgb(var(--brand))]">Open assignments <ArrowRight className="h-3.5 w-3.5" /></Link>
          </div>
        </Panel>

        <Panel title="Published results" description="Your report cards">
          {remarks.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">No report cards have been published yet. They appear here as soon as the school publishes them.</p>
          ) : (
            <ul className="divide-y">
              {remarks.map(({ r, termName, sessionName }) => (
                <li key={r.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div>
                    <p className="text-sm font-semibold">{sessionName} · {termName}</p>
                    <p className="text-xs text-muted-foreground">Published {formatDateTime(r.publishedAt)}</p>
                  </div>
                  <Button asChild variant="outline" size="sm">
                    <Link href={`${base}/results?term=${r.termId}`}>View report <ArrowRight /></Link>
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="Notices & announcements" description="From your school">
        {announcements.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-muted-foreground">No announcements yet.</p>
        ) : (
          <ul className="divide-y">
            {announcements.map((a) => (
              <li key={a.id} className="px-5 py-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  {a.pinned ? <Pill tone="amber">Pinned</Pill> : null}
                  <p className="text-sm font-bold"><Megaphone className="mr-1 inline h-3.5 w-3.5 text-[rgb(var(--brand))]" />{a.title}</p>
                  <span className="text-[11px] text-muted-foreground">{formatTimeAgo(a.publishedAt)}</span>
                </div>
                <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{a.body}</p>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
