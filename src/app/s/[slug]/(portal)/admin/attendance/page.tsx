import { and, asc, eq, sql } from "drizzle-orm";
import { CalendarCheck } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { listArms } from "@/lib/school-queries";
import { markAttendanceAction } from "@/actions/admin";
import { PageHeader } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/fields";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { EmptyRow, Panel, Pill, Table, TableWrap, Td, Th, Tr, statusTone, pretty } from "@/components/portal/ui";

export const dynamic = "force-dynamic";

const STATUS_OPTIONS = [
  { v: "present", label: "Present" },
  { v: "late", label: "Late" },
  { v: "absent", label: "Absent" },
  { v: "excused", label: "Excused" },
];

export default async function AdminAttendancePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ arm?: string; date?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await requirePortal(slug, "admin");
  const db = await getDb();
  const schoolId = ctx.school.id;
  const today = new Date().toISOString().slice(0, 10);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? "") ? (sp.date as string) : today;
  const arms = await listArms(db, schoolId);
  const selected = arms.find((a) => a.id === sp.arm) ?? arms[0] ?? null;

  const [roster, existing, markedToday] = await Promise.all([
    selected
      ? db
          .select({ id: s.students.id, admissionNumber: s.students.admissionNumber, firstName: s.students.firstName, lastName: s.students.lastName, gender: s.students.gender })
          .from(s.students)
          .where(and(eq(s.students.schoolId, schoolId), eq(s.students.armId, selected.id), eq(s.students.status, "active")))
          .orderBy(asc(s.students.lastName), asc(s.students.firstName))
      : Promise.resolve([]),
    selected
      ? db.select().from(s.attendanceRecords).where(and(eq(s.attendanceRecords.schoolId, schoolId), eq(s.attendanceRecords.armId, selected.id), eq(s.attendanceRecords.date, date)))
      : Promise.resolve([]),
    db
      .select({ armId: s.attendanceRecords.armId, status: s.attendanceRecords.status, n: sql<number>`count(*)` })
      .from(s.attendanceRecords)
      .where(and(eq(s.attendanceRecords.schoolId, schoolId), eq(s.attendanceRecords.date, today)))
      .groupBy(s.attendanceRecords.armId, s.attendanceRecords.status),
  ]);
  const existingMap = new Map(existing.map((r) => [r.studentId, r.status]));
  const canMark = ctx.can("attendance:mark");

  return (
    <div className="space-y-6">
      <PageHeader title="Attendance" description="Take daily register per class arm. Attendance feeds into report cards and analytics." />

      <Panel>
        <form method="get" className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
          <Field label="Class arm" className="sm:w-64">
            <Select name="arm" defaultValue={selected?.id ?? ""}>
              {arms.map((a) => (
                <option key={a.id} value={a.id}>{a.label}</option>
              ))}
            </Select>
          </Field>
          <Field label="Date" className="sm:w-48">
            <Input type="date" name="date" defaultValue={date} />
          </Field>
          <Button type="submit" variant="secondary">Open register</Button>
        </form>
      </Panel>

      {arms.length === 0 ? (
        <Panel><p className="px-5 py-10 text-center text-sm text-muted-foreground">Create classes and class arms first.</p></Panel>
      ) : !selected ? null : (
        <Panel
          title={`${selected.label} · ${date}`}
          description={`${roster.length} active student${roster.length === 1 ? "" : "s"} · ${existing.length} already marked`}
          actions={existing.length && !canMark ? <Pill tone="green">Saved</Pill> : null}
        >
          {roster.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted-foreground">No active students are assigned to this class arm yet. Assign students from the Students page.</p>
          ) : (
            <ActionForm action={markAttendanceAction} className="p-0">
              <input type="hidden" name="slug" value={slug} />
              <input type="hidden" name="armId" value={selected.id} />
              <input type="hidden" name="date" value={date} />
              <TableWrap>
                <Table>
                  <thead>
                    <tr>
                      <Th>#</Th>
                      <Th>Student</Th>
                      <Th>Admission no.</Th>
                      {STATUS_OPTIONS.map((o) => (
                        <Th key={o.v} className="text-center">{o.label}</Th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {roster.map((st, i) => {
                      const cur = existingMap.get(st.id) ?? "present";
                      return (
                        <Tr key={st.id}>
                          <Td className="text-xs text-muted-foreground">{i + 1}</Td>
                          <Td className="font-semibold">{st.lastName} {st.firstName}</Td>
                          <Td className="font-mono text-xs">{st.admissionNumber}</Td>
                          {STATUS_OPTIONS.map((o) => (
                            <Td key={o.v} className="text-center">
                              <input
                                type="radio"
                                name={`status_${st.id}`}
                                value={o.v}
                                defaultChecked={cur === o.v}
                                disabled={!canMark}
                                aria-label={`${o.label} for ${st.firstName} ${st.lastName}`}
                                className="h-4 w-4 accent-[hsl(var(--brand))]"
                              />
                            </Td>
                          ))}
                        </Tr>
                      );
                    })}
                  </tbody>
                </Table>
              </TableWrap>
              {canMark ? (
                <div className="flex items-center justify-between gap-3 border-t p-4">
                  <p className="text-xs text-muted-foreground">Saving again updates the existing register for this date.</p>
                  <SubmitButton variant="brand"><CalendarCheck /> Save register</SubmitButton>
                </div>
              ) : null}
            </ActionForm>
          )}
        </Panel>
      )}

      <Panel title="Today across the school" description={`Registers recorded for ${today}`}>
        <TableWrap>
          <Table>
            <thead><tr><Th>Class arm</Th><Th>Marked</Th><Th>Present</Th><Th>Absent</Th><Th>Late</Th><Th>Excused</Th></tr></thead>
            <tbody>
              {arms.map((a) => {
                const rows = markedToday.filter((r) => r.armId === a.id);
                const total = rows.reduce((x, r) => x + Number(r.n), 0);
                if (!total) return null;
                const get = (st: string) => Number(rows.find((r) => r.status === st)?.n ?? 0);
                return (
                  <Tr key={a.id}>
                    <Td className="font-semibold">{a.label}</Td>
                    <Td>{total}</Td>
                    <Td><Pill tone="green">{get("present")}</Pill></Td>
                    <Td><Pill tone="red">{get("absent")}</Pill></Td>
                    <Td><Pill tone="amber">{get("late")}</Pill></Td>
                    <Td><Pill tone="blue">{get("excused")}</Pill></Td>
                  </Tr>
                );
              })}
              {markedToday.length === 0 ? <EmptyRow colSpan={6}>No attendance has been marked today yet.</EmptyRow> : null}
            </tbody>
          </Table>
        </TableWrap>
      </Panel>
    </div>
  );
}
