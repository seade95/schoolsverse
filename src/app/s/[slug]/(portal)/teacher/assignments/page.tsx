import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { CalendarClock, CheckCircle2, ClipboardList, Plus } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { loadTeacherData } from "@/lib/teacher-queries";
import { createAssignmentAction, gradeSubmissionAction } from "@/actions/learning";
import { PageHeader } from "@/components/ui/misc";
import { Field, Input, Select, Textarea } from "@/components/ui/fields";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Collapsible, Panel, Pill, statusTone, pretty } from "@/components/portal/ui";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function TeacherAssignmentsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ arm?: string; subject?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await requirePortal(slug, "teacher");
  const db = await getDb();
  const schoolId = ctx.school.id;
  const td = await loadTeacherData(ctx);
  const teacherId = td.staff?.id ?? ctx.user!.id;
  const canManage = ctx.can("assignments:manage");

  const pairs = td.pairs;
  const arms = td.assignableArms;
  const subjects = Array.from(new Map(pairs.map((p) => [p.subjectId, { id: p.subjectId, name: p.subjectName, code: p.subjectCode }])).values());

  const assignments = await db
    .select({ a: s.assignments, subjectName: s.subjects.name, armName: s.arms.name, className: s.classes.name })
    .from(s.assignments)
    .innerJoin(s.subjects, eq(s.subjects.id, s.assignments.subjectId))
    .innerJoin(s.arms, eq(s.arms.id, s.assignments.armId))
    .innerJoin(s.classes, eq(s.classes.id, s.arms.classId))
    .where(and(eq(s.assignments.schoolId, schoolId), eq(s.assignments.teacherId, teacherId)))
    .orderBy(desc(s.assignments.dueAt))
    .limit(40);

  const ids = assignments.map((x) => x.a.id);
  const subs = ids.length
    ? await db
        .select({ sub: s.assignmentSubmissions, firstName: s.students.firstName, lastName: s.students.lastName, admissionNumber: s.students.admissionNumber })
        .from(s.assignmentSubmissions)
        .innerJoin(s.students, eq(s.students.id, s.assignmentSubmissions.studentId))
        .where(and(eq(s.assignmentSubmissions.schoolId, schoolId), inArray(s.assignmentSubmissions.assignmentId, ids)))
        .orderBy(asc(s.students.lastName))
    : [];
  const subsByAssignment = new Map<string, typeof subs>();
  for (const sub of subs) {
    const list = subsByAssignment.get(sub.sub.assignmentId) ?? [];
    list.push(sub);
    subsByAssignment.set(sub.sub.assignmentId, list);
  }
  const ungraded = subs.filter((x) => x.sub.score === null).length;
  const activeStudentsByArm = new Map<string, number>();
  if (arms.length) {
    const counts = await db
      .select({ armId: s.students.armId, n: sql<number>`count(*)` })
      .from(s.students)
      .where(and(eq(s.students.schoolId, schoolId), eq(s.students.status, "active"), inArray(s.students.armId, arms.map((a) => a.id))))
      .groupBy(s.students.armId);
    for (const c of counts) if (c.armId) activeStudentsByArm.set(c.armId, Number(c.n));
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Assignments" description={`${assignments.length} assignment${assignments.length === 1 ? "" : "s"} · ${subs.length} submission${subs.length === 1 ? "" : "s"} · ${ungraded} awaiting grade`} />

      {canManage && arms.length && subjects.length ? (
        <Collapsible summary={<span className="inline-flex items-center gap-2"><Plus className="h-4 w-4" /> Create an assignment</span>} open={assignments.length === 0}>
          <ActionForm action={createAssignmentAction} resetOnSuccess>
            <input type="hidden" name="slug" value={slug} />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Class arm" required>
                <Select name="armId" required defaultValue={arms.find((a) => a.id === sp.arm)?.id ?? arms[0]?.id ?? ""}>
                  {arms.map((a) => (
                    <option key={a.id} value={a.id}>{a.label}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Subject" required>
                <Select name="subjectId" required defaultValue={subjects.find((x) => x.id === sp.subject)?.id ?? subjects[0]?.id ?? ""}>
                  {subjects.map((x) => (
                    <option key={x.id} value={x.id}>{x.name}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Due date & time" required className="lg:col-span-2">
                <Input type="datetime-local" name="dueAt" required defaultValue={new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 16)} />
              </Field>
              <Field label="Title" required className="sm:col-span-2 lg:col-span-3">
                <Input name="title" required placeholder="Mathematics: quadratic equations worksheet" />
              </Field>
              <Field label="Max score" required>
                <Input type="number" name="maxScore" min={1} max={100} defaultValue={20} required />
              </Field>
            </div>
            <Field label="Instructions"><Textarea name="description" rows={3} placeholder="Explain what students should do, any pages to read and how they should submit." /></Field>
            <SubmitButton variant="brand">Publish assignment</SubmitButton>
            <p className="text-xs text-muted-foreground">Students in the selected class arm get an instant notification and can submit their work online.</p>
          </ActionForm>
        </Collapsible>
      ) : !arms.length ? (
        <Panel><p className="px-5 py-10 text-center text-sm text-muted-foreground">You have no assigned classes yet, so you cannot create assignments.</p></Panel>
      ) : null}

      {assignments.length === 0 ? (
        <Panel><p className="px-5 py-10 text-center text-sm text-muted-foreground">No assignments yet. Create your first assignment above.</p></Panel>
      ) : (
        <div className="space-y-4">
          {assignments.map(({ a, subjectName, className, armName }) => {
            const list = subsByAssignment.get(a.id) ?? [];
            const graded = list.filter((x) => x.sub.score !== null).length;
            const totalStudents = activeStudentsByArm.get(a.armId) ?? 0;
            const overdue = new Date(a.dueAt).getTime() < Date.now();
            return (
              <Panel
                key={a.id}
                title={
                  <span className="inline-flex flex-wrap items-center gap-2">
                    <ClipboardList className="h-4 w-4 text-[hsl(var(--brand))]" /> {a.title}
                  </span>
                }
                description={`${subjectName} · ${className} ${armName} · due ${formatDateTime(a.dueAt)} · max ${a.maxScore} marks`}
                actions={
                  <>
                    {overdue ? <Pill tone="slate">Closed</Pill> : <Pill tone="blue">Open</Pill>}
                    <Pill tone={graded === list.length && list.length > 0 ? "green" : "amber"}>{list.length} / {totalStudents} submitted</Pill>
                  </>
                }
              >
                {a.description ? <p className="whitespace-pre-line border-b px-5 py-3 text-sm text-muted-foreground">{a.description}</p> : null}
                {list.length === 0 ? (
                  <p className="px-5 py-6 text-center text-sm text-muted-foreground">No submissions yet. Students will receive a notification and submit from their portal.</p>
                ) : (
                  <ul className="divide-y">
                    {list.map(({ sub, firstName, lastName, admissionNumber }) => (
                      <li key={sub.id} className="flex flex-col gap-3 px-5 py-4 lg:flex-row lg:items-start lg:justify-between">
                        <div className="min-w-0 lg:max-w-[55%]">
                          <p className="text-sm font-bold">{lastName} {firstName} <span className="font-mono text-[11px] font-normal text-muted-foreground">· {admissionNumber}</span></p>
                          <p className="mt-1 whitespace-pre-line rounded-xl bg-muted/40 px-3 py-2 text-sm">{sub.content || <span className="text-muted-foreground">(No written response)</span>}</p>
                          <p className="mt-1 text-[11px] text-muted-foreground">Submitted {formatDateTime(sub.submittedAt)}</p>
                        </div>
                        <div className="shrink-0 lg:w-80">
                          {sub.score !== null ? (
                            <div className="rounded-xl border bg-muted/20 p-3">
                              <p className="flex items-center gap-1.5 text-sm font-bold"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> Graded: {sub.score} / {a.maxScore}</p>
                              {sub.feedback ? <p className="mt-1 text-xs text-muted-foreground">“{sub.feedback}”</p> : null}
                            </div>
                          ) : canManage ? (
                            <ActionForm action={gradeSubmissionAction} className="rounded-xl border p-3">
                              <input type="hidden" name="slug" value={slug} />
                              <input type="hidden" name="submissionId" value={sub.id} />
                              <div className="grid grid-cols-[1fr_auto] gap-2">
                                <Field label={`Score (/${a.maxScore})`}>
                                  <Input type="number" name="score" min={0} max={a.maxScore} required className="h-9" />
                                </Field>
                                <div className="flex items-end">
                                  <SubmitButton size="sm" variant="brand">Grade</SubmitButton>
                                </div>
                              </div>
                              <Field label="Feedback">
                                <Input name="feedback" placeholder="Nice work — watch your signs." className="h-9 text-xs" />
                              </Field>
                            </ActionForm>
                          ) : (
                            <Pill tone={statusTone("pending")}>{pretty("ungraded")}</Pill>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex items-center gap-2 border-t px-5 py-3 text-xs text-muted-foreground">
                  <CalendarClock className="h-3.5 w-3.5" /> {graded} of {list.length} submission{list.length === 1 ? "" : "s"} graded
                </div>
              </Panel>
            );
          })}
        </div>
      )}
    </div>
  );
}
