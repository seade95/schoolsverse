import Link from "next/link";
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { ArrowRight, Award, BookOpen, CalendarCheck, ClipboardList, MonitorCheck, NotebookPen, Users } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { loadTeacherData } from "@/lib/teacher-queries";
import { activeTerm } from "@/lib/school-queries";
import { PageHeader, StatCard } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Panel, Pill, Table, TableWrap, Td, Th, Tr, EmptyRow } from "@/components/portal/ui";
import { formatTimeAgo } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function TeacherHome({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, "teacher");
  const db = await getDb();
  const schoolId = ctx.school.id;
  const td = await loadTeacherData(ctx);
  const armIds = td.assignableArms.map((a) => a.id);
  const staffId = td.staff?.id ?? "";
  const base = `/s/${slug}/teacher`;
  const term = await activeTerm(db, schoolId);

  const [studentCountRows, assignments, pendingRows, examRows, slots] = await Promise.all([
    armIds.length
      ? db.select({ n: sql<number>`count(*)` }).from(s.students).where(and(eq(s.students.schoolId, schoolId), eq(s.students.status, "active"), inArray(s.students.armId, armIds)))
      : Promise.resolve([{ n: 0 }]),
    staffId
      ? db
          .select({ a: s.assignments, armName: s.arms.name, className: s.classes.name, subjectName: s.subjects.name })
          .from(s.assignments)
          .innerJoin(s.arms, eq(s.arms.id, s.assignments.armId))
          .innerJoin(s.classes, eq(s.classes.id, s.arms.classId))
          .innerJoin(s.subjects, eq(s.subjects.id, s.assignments.subjectId))
          .where(and(eq(s.assignments.schoolId, schoolId), eq(s.assignments.teacherId, staffId)))
          .orderBy(sql`${s.assignments.createdAt} desc`)
          .limit(5)
      : Promise.resolve([]),
    staffId
      ? db
          .select({ n: sql<number>`count(*)` })
          .from(s.assignmentSubmissions)
          .innerJoin(s.assignments, eq(s.assignments.id, s.assignmentSubmissions.assignmentId))
          .where(and(eq(s.assignmentSubmissions.schoolId, schoolId), eq(s.assignments.teacherId, staffId), isNull(s.assignmentSubmissions.gradedAt)))
      : Promise.resolve([{ n: 0 }]),
    armIds.length
      ? db.select({ n: sql<number>`count(*)` }).from(s.exams).where(and(eq(s.exams.schoolId, schoolId), eq(s.exams.status, "published"), inArray(s.exams.armId, armIds)))
      : Promise.resolve([{ n: 0 }]),
    staffId
      ? db
          .select({ slot: s.timetableSlots, subjectName: s.subjects.name, armName: s.arms.name, className: s.classes.name })
          .from(s.timetableSlots)
          .innerJoin(s.subjects, eq(s.subjects.id, s.timetableSlots.subjectId))
          .innerJoin(s.arms, eq(s.arms.id, s.timetableSlots.armId))
          .innerJoin(s.classes, eq(s.classes.id, s.arms.classId))
          .where(and(eq(s.timetableSlots.schoolId, schoolId), eq(s.timetableSlots.teacherId, staffId)))
          .orderBy(asc(s.timetableSlots.dayOfWeek), asc(s.timetableSlots.startTime))
      : Promise.resolve([]),
  ]);
  const studentCount = Number(studentCountRows[0]?.n ?? 0);
  const pendingSubs = Number(pendingRows[0]?.n ?? 0);
  const examCount = Number(examRows[0]?.n ?? 0);
  const jsDay = new Date().getDay();
  const todaySlots = slots.filter((x) => x.slot.dayOfWeek === (jsDay === 0 ? 1 : jsDay));

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Good day, ${ctx.user?.name?.split(" ")[0] ?? "Teacher"}`}
        description={`${td.staff?.jobTitle || "Teacher"} · ${term ? term.label : "No active term"} · ${td.arms.length} class${td.arms.length === 1 ? "" : "s"} · ${td.pairs.length} subject assignment${td.pairs.length === 1 ? "" : "s"}`}
        actions={
          <>
            <Button asChild variant="outline" size="sm"><Link href={`${base}/attendance`}><CalendarCheck /> Take attendance</Link></Button>
            <Button asChild variant="brand" size="sm"><Link href={`${base}/results`}><Award /> Enter results</Link></Button>
          </>
        }
      />

      {!td.staff ? (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
          Your login is not linked to a staff record yet. Ask your school admin to add you under Staff so your classes, timetable and results appear here.
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="My students" value={studentCount} icon={<Users className="h-4 w-4" />} hint={`${td.arms.length} class arm${td.arms.length === 1 ? "" : "s"}`} />
        <StatCard label="Subjects taught" value={td.pairs.length} icon={<BookOpen className="h-4 w-4" />} hint={td.pairs.slice(0, 2).map((p) => p.subjectName).join(", ") || "None assigned"} />
        <StatCard label="Ungraded submissions" value={pendingSubs} icon={<ClipboardList className="h-4 w-4" />} hint="Awaiting your feedback" />
        <StatCard label="Open CBT exams" value={examCount} icon={<MonitorCheck className="h-4 w-4" />} hint="Published to your classes" />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Today's lessons" description={["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][jsDay]}>
          {todaySlots.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">No lessons scheduled for today. Enjoy the prep time — or check your full timetable.</p>
          ) : (
            <TableWrap>
              <Table>
                <thead><tr><Th>Time</Th><Th>Subject</Th><Th>Class</Th><Th>Room</Th></tr></thead>
                <tbody>
                  {todaySlots.map(({ slot, subjectName, className, armName }) => (
                    <Tr key={slot.id}>
                      <Td className="font-mono text-xs">{slot.startTime}–{slot.endTime}</Td>
                      <Td className="font-semibold">{subjectName}</Td>
                      <Td>{className} {armName}</Td>
                      <Td>{slot.room || "—"}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </TableWrap>
          )}
          <div className="border-t px-5 py-3">
            <Link href={`${base}/timetable`} className="inline-flex items-center gap-1 text-xs font-bold text-[hsl(var(--brand))]">Full timetable <ArrowRight className="h-3.5 w-3.5" /></Link>
          </div>
        </Panel>

        <Panel title="Recent assignments" description="Latest homework you published">
          {assignments.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">You have not published any assignments yet.</p>
          ) : (
            <ul className="divide-y">
              {assignments.map(({ a, subjectName, className, armName }) => (
                <li key={a.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{a.title}</p>
                    <p className="text-xs text-muted-foreground">{subjectName} · {className} {armName} · max {a.maxScore}</p>
                  </div>
                  <span className="shrink-0 text-[11px] text-muted-foreground">{formatTimeAgo(a.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="border-t px-5 py-3">
            <Link href={`${base}/assignments`} className="inline-flex items-center gap-1 text-xs font-bold text-[hsl(var(--brand))]">Manage assignments <ArrowRight className="h-3.5 w-3.5" /></Link>
          </div>
        </Panel>
      </div>

      <Panel title="My classes & subjects" description="Subjects you teach per class arm. Use the quick links to jump straight to attendance, results or lesson notes.">
        <TableWrap>
          <Table>
            <thead><tr><Th>Class arm</Th><Th>Level</Th><Th>Subject</Th><Th>Actions</Th></tr></thead>
            <tbody>
              {td.pairs.length === 0 ? (
                <EmptyRow colSpan={4}>No subjects are assigned to you yet. Ask your school admin to assign subjects to you under Classes &amp; subjects.</EmptyRow>
              ) : (
                td.pairs.map((p) => (
                  <Tr key={`${p.armId}-${p.subjectId}`}>
                    <Td className="font-semibold">{p.armLabel}</Td>
                    <Td className="uppercase">{p.level}</Td>
                    <Td>{p.subjectName} <span className="font-mono text-xs text-muted-foreground">({p.subjectCode})</span></Td>
                    <Td>
                      <div className="flex flex-wrap gap-1.5">
                        <Link href={`${base}/results?arm=${p.armId}&subject=${p.subjectId}`} className="rounded-full border px-2.5 py-1 text-[11px] font-semibold hover:bg-muted">Results</Link>
                        <Link href={`${base}/attendance?arm=${p.armId}`} className="rounded-full border px-2.5 py-1 text-[11px] font-semibold hover:bg-muted">Attendance</Link>
                        <Link href={`${base}/assignments?arm=${p.armId}&subject=${p.subjectId}`} className="rounded-full border px-2.5 py-1 text-[11px] font-semibold hover:bg-muted">Assignments</Link>
                        <Link href={`${base}/lesson-notes?arm=${p.armId}&subject=${p.subjectId}`} className="rounded-full border px-2.5 py-1 text-[11px] font-semibold hover:bg-muted">Lesson notes</Link>
                        <Link href={`${base}/cbt?arm=${p.armId}&subject=${p.subjectId}`} className="rounded-full border px-2.5 py-1 text-[11px] font-semibold hover:bg-muted">CBT</Link>
                      </div>
                    </Td>
                  </Tr>
                ))
              )}
            </tbody>
          </Table>
        </TableWrap>
      </Panel>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { href: `${base}/assignments`, label: "Assignments", icon: <ClipboardList className="h-4 w-4" />, note: "Create, grade & give feedback" },
          { href: `${base}/lesson-notes`, label: "Lesson notes", icon: <NotebookPen className="h-4 w-4" />, note: "Weekly scheme & notes" },
          { href: `${base}/cbt`, label: "CBT exams", icon: <MonitorCheck className="h-4 w-4" />, note: "Timed auto-marked quizzes" },
          { href: `${base}/messages`, label: "Messages", icon: <Users className="h-4 w-4" />, note: "Parents & colleagues" },
        ].map((x) => (
          <Link key={x.href} href={x.href} className="sv-card group p-4 transition-shadow hover:shadow-md">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[hsl(var(--brand)/0.12)] text-[hsl(var(--brand))]">{x.icon}</span>
            <p className="mt-3 flex items-center gap-1 text-sm font-bold">{x.label} <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" /></p>
            <p className="text-xs text-muted-foreground">{x.note}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
