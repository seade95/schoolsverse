import { and, asc, eq } from "drizzle-orm";
import { CalendarCheck } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { loadTeacherData } from "@/lib/teacher-queries";
import { markAttendanceAction } from "@/actions/admin";
import { PageHeader } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/fields";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Panel, Pill } from "@/components/portal/ui";

export const dynamic = "force-dynamic";

const STATUS_OPTIONS = [
  { v: "present", label: "Present" },
  { v: "late", label: "Late" },
  { v: "absent", label: "Absent" },
  { v: "excused", label: "Excused" },
];

export default async function TeacherAttendancePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ arm?: string; date?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await requirePortal(slug, "teacher");
  const db = await getDb();
  const schoolId = ctx.school.id;
  const td = await loadTeacherData(ctx);
  const arms = td.assignableArms;
  const today = new Date().toISOString().slice(0, 10);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? "") ? (sp.date as string) : today;
  const selected = arms.find((a) => a.id === sp.arm) ?? arms[0] ?? null;

  const [roster, existing] = await Promise.all([
    selected
      ? db
          .select({ id: s.students.id, admissionNumber: s.students.admissionNumber, firstName: s.students.firstName, lastName: s.students.lastName })
          .from(s.students)
          .where(and(eq(s.students.schoolId, schoolId), eq(s.students.armId, selected.id), eq(s.students.status, "active")))
          .orderBy(asc(s.students.lastName), asc(s.students.firstName))
      : Promise.resolve([]),
    selected
      ? db.select().from(s.attendanceRecords).where(and(eq(s.attendanceRecords.schoolId, schoolId), eq(s.attendanceRecords.armId, selected.id), eq(s.attendanceRecords.date, date)))
      : Promise.resolve([]),
  ]);
  const existingMap = new Map(existing.map((r) => [r.studentId, r.status]));
  const canMark = ctx.can("attendance:mark");

  return (
    <div className="space-y-6">
      <PageHeader title="Attendance register" description="Mark daily attendance for your class arms. Saved registers update report cards and attendance analytics instantly." />

      {arms.length === 0 ? (
        <Panel><p className="px-5 py-10 text-center text-sm text-muted-foreground">You have no class arms yet. Ask the school admin to assign you as a form teacher or subject teacher.</p></Panel>
      ) : (
        <>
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

          {selected ? (
            <Panel
              title={`${selected.label} · ${date}`}
              description={`${roster.length} active student${roster.length === 1 ? "" : "s"} · ${existing.length} already marked`}
              actions={existing.length ? <Pill tone="green">Register saved</Pill> : <Pill tone="amber">Not marked yet</Pill>}
            >
              {roster.length === 0 ? (
                <p className="px-5 py-10 text-center text-sm text-muted-foreground">No active students are assigned to this class arm yet.</p>
              ) : (
                <ActionForm action={markAttendanceAction} className="p-0">
                  <input type="hidden" name="slug" value={slug} />
                  <input type="hidden" name="armId" value={selected.id} />
                  <input type="hidden" name="date" value={date} />
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] text-left text-sm">
                      <thead>
                        <tr>
                          <th className="whitespace-nowrap border-b bg-milk-deep/60 px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">#</th>
                          <th className="whitespace-nowrap border-b bg-milk-deep/60 px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Student</th>
                          <th className="whitespace-nowrap border-b bg-milk-deep/60 px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Admission no.</th>
                          {STATUS_OPTIONS.map((o) => (
                            <th key={o.v} className="whitespace-nowrap border-b bg-milk-deep/60 px-4 py-2.5 text-center text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{o.label}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {roster.map((st, i) => {
                          const cur = existingMap.get(st.id) ?? "present";
                          return (
                            <tr key={st.id} className="border-b last:border-b-0">
                              <td className="px-4 py-3 text-xs text-muted-foreground">{i + 1}</td>
                              <td className="px-4 py-3 font-semibold">{st.lastName} {st.firstName}</td>
                              <td className="px-4 py-3 font-mono text-xs">{st.admissionNumber}</td>
                              {STATUS_OPTIONS.map((o) => (
                                <td key={o.v} className="px-4 py-3 text-center">
                                  <input
                                    type="radio"
                                    name={`status_${st.id}`}
                                    value={o.v}
                                    defaultChecked={cur === o.v}
                                    disabled={!canMark}
                                    aria-label={`${o.label} for ${st.firstName} ${st.lastName}`}
                                    className="h-4 w-4 accent-[rgb(var(--brand))]"
                                  />
                                </td>
                              ))}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  {canMark ? (
                    <div className="flex items-center justify-between gap-3 border-t p-4">
                      <p className="text-xs text-muted-foreground">Saving again updates the existing register for this date.</p>
                      <SubmitButton variant="brand"><CalendarCheck /> Save register</SubmitButton>
                    </div>
                  ) : null}
                </ActionForm>
              )}
            </Panel>
          ) : null}
        </>
      )}
    </div>
  );
}
