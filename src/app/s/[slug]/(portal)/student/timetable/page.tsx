import { and, asc, eq } from "drizzle-orm";
import { Clock } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { currentStudent } from "@/lib/portal-data";
import { PageHeader } from "@/components/ui/misc";
import { Panel } from "@/components/portal/ui";

export const dynamic = "force-dynamic";

const DAYS = [
  { n: 1, label: "Monday" },
  { n: 2, label: "Tuesday" },
  { n: 3, label: "Wednesday" },
  { n: 4, label: "Thursday" },
  { n: 5, label: "Friday" },
];

export default async function StudentTimetablePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, "student");
  const db = await getDb();
  const student = await currentStudent(ctx);

  if (!student) {
    return (
      <div className="space-y-6">
        <PageHeader title="My timetable" />
        <Panel><p className="px-5 py-10 text-center text-sm text-muted-foreground">Your student profile is not linked yet. Contact the school office.</p></Panel>
      </div>
    );
  }

  const slots = student.armId
    ? await db
        .select({ slot: s.timetableSlots, subjectName: s.subjects.name, subjectCode: s.subjects.code, teacherFirst: s.staff.firstName, teacherLast: s.staff.lastName })
        .from(s.timetableSlots)
        .innerJoin(s.subjects, eq(s.subjects.id, s.timetableSlots.subjectId))
        .leftJoin(s.staff, eq(s.staff.id, s.timetableSlots.teacherId))
        .where(and(eq(s.timetableSlots.schoolId, ctx.school.id), eq(s.timetableSlots.armId, student.armId)))
        .orderBy(asc(s.timetableSlots.dayOfWeek), asc(s.timetableSlots.startTime))
    : [];
  const today = new Date().getDay();

  return (
    <div className="space-y-6">
      <PageHeader title="My timetable" description={`${slots.length} lesson${slots.length === 1 ? "" : "s"} per week${student.armId ? "" : " — no class arm assigned"}`} />

      {slots.length === 0 ? (
        <Panel>
          <div className="flex flex-col items-center gap-2 px-5 py-12 text-center">
            <Clock className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm font-semibold">No timetable yet</p>
            <p className="max-w-md text-xs text-muted-foreground">Your school has not published a timetable for your class arm yet. Check back later.</p>
          </div>
        </Panel>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          {DAYS.map((d) => {
            const daySlots = slots.filter((x) => x.slot.dayOfWeek === d.n);
            const isToday = today === d.n;
            return (
              <div key={d.n} className={`sv-card overflow-hidden ${isToday ? "ring-2 ring-[hsl(var(--brand))]" : ""}`}>
                <div className="flex items-center justify-between border-b px-4 py-2.5">
                  <p className="text-sm font-extrabold">{d.label}</p>
                  {isToday ? <span className="rounded-full bg-[hsl(var(--brand))] px-2 py-0.5 text-[10px] font-bold text-[hsl(var(--brand-foreground))]">Today</span> : null}
                </div>
                {daySlots.length === 0 ? (
                  <p className="px-4 py-6 text-center text-xs text-muted-foreground">No lessons</p>
                ) : (
                  <ul className="divide-y">
                    {daySlots.map(({ slot, subjectName, teacherFirst, teacherLast }) => (
                      <li key={slot.id} className="px-4 py-3">
                        <p className="font-mono text-[11px] font-bold text-[hsl(var(--brand))]">{slot.startTime}–{slot.endTime}</p>
                        <p className="text-sm font-semibold">{subjectName}</p>
                        <p className="text-xs text-muted-foreground">
                          {teacherFirst ? `${teacherLast} ${teacherFirst}` : "Teacher TBA"}{slot.room ? ` · ${slot.room}` : ""}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
