import { and, asc, eq } from "drizzle-orm";
import { CalendarClock } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { loadTeacherData } from "@/lib/teacher-queries";
import { PageHeader } from "@/components/ui/misc";
import { EmptyRow, Panel, Table, TableWrap, Td, Th, Tr } from "@/components/portal/ui";

export const dynamic = "force-dynamic";

const DAYS = [
  { n: 1, label: "Monday" },
  { n: 2, label: "Tuesday" },
  { n: 3, label: "Wednesday" },
  { n: 4, label: "Thursday" },
  { n: 5, label: "Friday" },
];

export default async function TeacherTimetablePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, "teacher");
  const db = await getDb();
  const schoolId = ctx.school.id;
  const td = await loadTeacherData(ctx);
  const staffId = td.staff?.id ?? "";

  const slots = staffId
    ? await db
        .select({ slot: s.timetableSlots, subjectName: s.subjects.name, subjectCode: s.subjects.code, armName: s.arms.name, className: s.classes.name })
        .from(s.timetableSlots)
        .innerJoin(s.subjects, eq(s.subjects.id, s.timetableSlots.subjectId))
        .innerJoin(s.arms, eq(s.arms.id, s.timetableSlots.armId))
        .innerJoin(s.classes, eq(s.classes.id, s.arms.classId))
        .where(and(eq(s.timetableSlots.schoolId, schoolId), eq(s.timetableSlots.teacherId, staffId)))
        .orderBy(asc(s.timetableSlots.dayOfWeek), asc(s.timetableSlots.startTime))
    : [];

  const formArmIds = td.assignableArms.filter((a) => !td.arms.some((x) => x.id === a.id)).map((a) => a.id);
  const today = new Date().getDay();

  return (
    <div className="space-y-6">
      <PageHeader title="My timetable" description={`${slots.length} lesson${slots.length === 1 ? "" : "s"} per week across ${new Set(slots.map((x) => `${x.className} ${x.armName}`)).size || 0} class${new Set(slots.map((x) => `${x.className} ${x.armName}`)).size === 1 ? "" : "es"}`} />

      {!staffId ? (
        <Panel><p className="px-5 py-10 text-center text-sm text-muted-foreground">Your account is not linked to a staff record, so no timetable can be shown.</p></Panel>
      ) : slots.length === 0 ? (
        <Panel><p className="px-5 py-10 text-center text-sm text-muted-foreground">No lessons have been assigned to you on the timetable yet. The school admin manages timetables under Timetable.</p></Panel>
      ) : (
        <>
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
                    <p className="px-4 py-6 text-center text-xs text-muted-foreground">Free day</p>
                  ) : (
                    <ul className="divide-y">
                      {daySlots.map(({ slot, subjectName, className, armName }) => (
                        <li key={slot.id} className="px-4 py-3">
                          <p className="font-mono text-[11px] font-bold text-[hsl(var(--brand))]">{slot.startTime}–{slot.endTime}</p>
                          <p className="text-sm font-semibold">{subjectName}</p>
                          <p className="text-xs text-muted-foreground">{className} {armName}{slot.room ? ` · ${slot.room}` : ""}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {slots.length ? (
        <Panel title="Full weekly schedule" description="All lessons assigned to you, in day & time order">
          <TableWrap>
            <Table>
              <thead><tr><Th>Day</Th><Th>Time</Th><Th>Subject</Th><Th>Class</Th><Th>Room</Th></tr></thead>
              <tbody>
                {DAYS.flatMap((d) => {
                  const daySlots = slots.filter((x) => x.slot.dayOfWeek === d.n);
                  if (!daySlots.length) return [];
                  return daySlots.map(({ slot, subjectName, subjectCode, className, armName }, i) => (
                    <Tr key={slot.id}>
                      <Td className="font-semibold">{i === 0 ? d.label : ""}</Td>
                      <Td className="font-mono text-xs">{slot.startTime}–{slot.endTime}</Td>
                      <Td>{subjectName} <span className="font-mono text-xs text-muted-foreground">({subjectCode})</span></Td>
                      <Td>{className} {armName}</Td>
                      <Td>{slot.room || "—"}</Td>
                    </Tr>
                  ));
                })}
              </tbody>
            </Table>
          </TableWrap>
        </Panel>
      ) : null}

      {formArmIds.length ? (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <CalendarClock className="h-4 w-4" /> You are also a form teacher for {formArmIds.length} class arm{formArmIds.length === 1 ? "" : "s"}. Ask the admin to add you to those timetables if needed.
        </p>
      ) : null}
    </div>
  );
}
