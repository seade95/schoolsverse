import Link from "next/link";
import { and, asc, eq } from "drizzle-orm";
import { CalendarClock, Plus } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { listArms } from "@/lib/school-queries";
import { addTimetableSlotAction, deleteTimetableSlotAction } from "@/actions/admin";
import { PageHeader } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/fields";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Collapsible, EmptyRow, Panel, Table, TableWrap, Td, Th, Tr } from "@/components/portal/ui";
import { InlineAction } from "@/components/portal/form-bits";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const DAYS = [
  { n: 1, label: "Monday" },
  { n: 2, label: "Tuesday" },
  { n: 3, label: "Wednesday" },
  { n: 4, label: "Thursday" },
  { n: 5, label: "Friday" },
];

export default async function AdminTimetablePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ arm?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await requirePortal(slug, "admin");
  const db = await getDb();
  const schoolId = ctx.school.id;
  const arms = await listArms(db, schoolId);
  const selected = arms.find((a) => a.id === sp.arm) ?? arms[0] ?? null;

  const [subjects, staffRows, slots] = await Promise.all([
    db.select().from(s.subjects).where(eq(s.subjects.schoolId, schoolId)).orderBy(asc(s.subjects.name)),
    db.select().from(s.staff).where(and(eq(s.staff.schoolId, schoolId), eq(s.staff.status, "active"))).orderBy(asc(s.staff.lastName)),
    selected
      ? db
          .select({ slot: s.timetableSlots, subjectName: s.subjects.name, subjectCode: s.subjects.code, teacherFirst: s.staff.firstName, teacherLast: s.staff.lastName })
          .from(s.timetableSlots)
          .innerJoin(s.subjects, eq(s.subjects.id, s.timetableSlots.subjectId))
          .leftJoin(s.staff, eq(s.staff.id, s.timetableSlots.teacherId))
          .where(and(eq(s.timetableSlots.schoolId, schoolId), eq(s.timetableSlots.armId, selected.id)))
          .orderBy(asc(s.timetableSlots.dayOfWeek), asc(s.timetableSlots.startTime))
      : Promise.resolve([]),
  ]);

  const canEdit = ctx.can("academics:manage") || ctx.can("timetable:manage");

  return (
    <div className="space-y-6">
      <PageHeader title="Timetable" description="Build weekly timetables per class arm. Clashes are checked automatically for both teachers and classes." />

      {arms.length === 0 ? (
        <Panel><p className="px-5 py-10 text-center text-sm text-muted-foreground">Create classes and class arms first from the Classes & subjects page.</p></Panel>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {arms.map((a) => (
              <Link
                key={a.id}
                href={`/s/${slug}/admin/timetable?arm=${a.id}`}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
                  selected?.id === a.id ? "bg-[rgb(var(--brand))] text-[rgb(var(--brand-foreground))]" : "hover:bg-lightgreen-50",
                )}
              >
                {a.label}
              </Link>
            ))}
          </div>

          {canEdit && selected ? (
            <Collapsible summary={<span className="inline-flex items-center gap-2"><Plus className="h-4 w-4" /> Add lesson to {selected.label}</span>}>
              <ActionForm action={addTimetableSlotAction} resetOnSuccess>
                <input type="hidden" name="slug" value={slug} />
                <input type="hidden" name="armId" value={selected.id} />
                <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
                  <Field label="Subject" required>
                    <Select name="subjectId" required defaultValue="">
                      <option value="" disabled>Select…</option>
                      {subjects.map((sub) => (
                        <option key={sub.id} value={sub.id}>{sub.name}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Teacher">
                    <Select name="teacherId" defaultValue={selected.formTeacherId ?? ""}>
                      <option value="">Unassigned</option>
                      {staffRows.map((st) => (
                        <option key={st.id} value={st.id}>{st.lastName} {st.firstName}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Day" required>
                    <Select name="dayOfWeek" defaultValue="1" required>
                      {DAYS.map((d) => (
                        <option key={d.n} value={d.n}>{d.label}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Start" required><Input type="time" name="startTime" defaultValue="08:00" required /></Field>
                  <Field label="End" required><Input type="time" name="endTime" defaultValue="08:40" required /></Field>
                  <Field label="Room"><Input name="room" placeholder="Room 12" /></Field>
                </div>
                <SubmitButton variant="brand">Add to timetable</SubmitButton>
              </ActionForm>
            </Collapsible>
          ) : null}

          <Panel title={`${selected?.label ?? "Timetable"} — weekly schedule`} description={`${slots.length} lesson${slots.length === 1 ? "" : "s"} scheduled`}>
            {slots.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-muted-foreground">No lessons scheduled for this arm yet.</p>
            ) : (
              <TableWrap>
                <Table>
                  <thead>
                    <tr><Th>Day</Th><Th>Time</Th><Th>Subject</Th><Th>Teacher</Th><Th>Room</Th>{canEdit ? <Th /> : null}</tr>
                  </thead>
                  <tbody>
                    {DAYS.flatMap((d) => {
                      const daySlots = slots.filter((x) => x.slot.dayOfWeek === d.n);
                      if (!daySlots.length) return [];
                      return daySlots.map(({ slot, subjectName, subjectCode, teacherFirst, teacherLast }, i) => (
                        <Tr key={slot.id}>
                          <Td className="font-semibold">{i === 0 ? d.label : ""}</Td>
                          <Td className="font-mono text-xs">{slot.startTime}–{slot.endTime}</Td>
                          <Td>{subjectName} <span className="font-mono text-xs text-muted-foreground">({subjectCode})</span></Td>
                          <Td>{teacherFirst ? `${teacherLast ?? ""} ${teacherFirst}` : <span className="text-muted-foreground">Unassigned</span>}</Td>
                          <Td>{slot.room || "—"}</Td>
                          {canEdit ? (
                            <Td className="text-right">
                              <InlineAction action={deleteTimetableSlotAction} fields={{ slug, id: slot.id }} label="Remove" variant="ghost" />
                            </Td>
                          ) : null}
                        </Tr>
                      ));
                    })}
                  </tbody>
                </Table>
              </TableWrap>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}
