import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { CheckCircle2, MonitorCheck, Plus, Radio, Users } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { loadTeacherData } from "@/lib/teacher-queries";
import { addExamQuestionAction, createExamAction, setExamStatusAction } from "@/actions/learning";
import { PageHeader } from "@/components/ui/misc";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/fields";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Collapsible, Panel, Pill, statusTone, pretty } from "@/components/portal/ui";
import { InlineAction } from "@/components/portal/form-bits";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function TeacherCbtPage({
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
  const canManage = ctx.can("exams:manage");
  const uniqueArms = td.assignableArms;
  const subjects = Array.from(new Map(td.pairs.map((p) => [p.subjectId, { id: p.subjectId, name: p.subjectName, code: p.subjectCode }])).values());

  const armIds = uniqueArms.map((a) => a.id);
  const exams = armIds.length
    ? await db
        .select({ e: s.exams, armName: s.arms.name, className: s.classes.name, subjectName: s.subjects.name })
        .from(s.exams)
        .innerJoin(s.arms, eq(s.arms.id, s.exams.armId))
        .innerJoin(s.classes, eq(s.classes.id, s.arms.classId))
        .innerJoin(s.subjects, eq(s.subjects.id, s.exams.subjectId))
        .where(and(eq(s.exams.schoolId, schoolId), inArray(s.exams.armId, armIds)))
        .orderBy(desc(s.exams.createdAt))
        .limit(50)
    : [];
  const examIds = exams.map((x) => x.e.id);
  const qRows = examIds.length
    ? await db.select().from(s.examQuestions).where(and(eq(s.examQuestions.schoolId, schoolId), inArray(s.examQuestions.examId, examIds))).orderBy(asc(s.examQuestions.sortOrder))
    : [];
  const attemptRows = examIds.length
    ? await db
        .select({ att: s.examAttempts, firstName: s.students.firstName, lastName: s.students.lastName })
        .from(s.examAttempts)
        .innerJoin(s.students, eq(s.students.id, s.examAttempts.studentId))
        .where(and(eq(s.examAttempts.schoolId, schoolId), inArray(s.examAttempts.examId, examIds)))
        .orderBy(asc(s.students.lastName))
    : [];
  type AttemptRow = (typeof attemptRows)[number];
  const qByExam = new Map<string, typeof qRows>();
  for (const q of qRows) {
    const list = qByExam.get(q.examId) ?? [];
    list.push(q);
    qByExam.set(q.examId, list);
  }
  const attByExam = new Map<string, AttemptRow[]>();
  for (const a of attemptRows) {
    const list = attByExam.get(a.att.examId) ?? [];
    list.push(a);
    attByExam.set(a.att.examId, list);
  }
  const done = attemptRows.filter((a) => a.att.status !== "in_progress").length;

  return (
    <div className="space-y-6">
      <PageHeader title="CBT & quizzes" description={`${exams.length} exam${exams.length === 1 ? "" : "s"} · ${qRows.length} question${qRows.length === 1 ? "" : "s"} · ${done} attempt${done === 1 ? "" : "s"} submitted. Students answer in their portal and scores are computed instantly.`} />

      {canManage && uniqueArms.length && subjects.length ? (
        <Collapsible summary={<span className="inline-flex items-center gap-2"><Plus className="h-4 w-4" /> Create a CBT exam</span>} open={exams.length === 0}>
          <ActionForm action={createExamAction} resetOnSuccess>
            <input type="hidden" name="slug" value={slug} />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Class arm" required>
                <Select name="armId" required defaultValue={uniqueArms.find((a) => a.id === sp.arm)?.id ?? uniqueArms[0]?.id ?? ""}>
                  {uniqueArms.map((a) => (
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
              <Field label="Duration (minutes)" required>
                <Input type="number" name="durationMinutes" min={1} max={240} defaultValue={30} required />
              </Field>
              <Field label="Status" required>
                <Select name="status" defaultValue="draft">
                  <option value="draft">Draft (not visible)</option>
                  <option value="published">Publish immediately</option>
                </Select>
              </Field>
            </div>
            <Field label="Exam title" required><Input name="title" required placeholder="First Term Mathematics Quiz" /></Field>
            <Field label="Instructions to students"><Textarea name="description" rows={2} placeholder="Answer all questions. You have 30 minutes." /></Field>
            <label className="flex items-center gap-2 text-sm"><Checkbox name="shuffle" defaultChecked /> Shuffle questions for each student</label>
            <SubmitButton variant="brand">Create exam</SubmitButton>
            <p className="text-xs text-muted-foreground">An exam must have at least one question before it can be published.</p>
          </ActionForm>
        </Collapsible>
      ) : !uniqueArms.length ? (
        <Panel><p className="px-5 py-10 text-center text-sm text-muted-foreground">You have no assigned classes yet.</p></Panel>
      ) : null}

      {exams.length === 0 ? (
        <Panel><p className="px-5 py-10 text-center text-sm text-muted-foreground">No CBT exams yet. Create one above, then add questions.</p></Panel>
      ) : (
        <div className="space-y-5">
          {exams.map(({ e, armName, className, subjectName }) => {
            const qs = qByExam.get(e.id) ?? [];
            const atts = attByExam.get(e.id) ?? [];
            const submitted = atts.filter((a) => a.att.status !== "in_progress");
            const avg = submitted.length ? Math.round(submitted.reduce((x, a) => x + (a.att.score ?? 0), 0) / submitted.length) : null;
            return (
              <Panel
                key={e.id}
                title={<span className="inline-flex flex-wrap items-center gap-2"><MonitorCheck className="h-4 w-4 text-[rgb(var(--brand))]" /> {e.title}</span>}
                description={`${subjectName} · ${className} ${armName} · ${e.durationMinutes} min · created ${formatDateTime(e.createdAt)}`}
                actions={
                  <>
                    <Pill tone={statusTone(e.status)}>{pretty(e.status)}</Pill>
                    {e.status !== "published" ? <InlineAction action={setExamStatusAction} fields={{ slug, id: e.id, status: "published" }} label={<><Radio /> Publish</>} variant="brand" pendingText="Publishing…" /> : null}
                    {e.status === "published" ? <InlineAction action={setExamStatusAction} fields={{ slug, id: e.id, status: "closed" }} label="Close exam" variant="outline" /> : null}
                    {e.status === "closed" ? <InlineAction action={setExamStatusAction} fields={{ slug, id: e.id, status: "draft" }} label="Return to draft" variant="ghost" /> : null}
                  </>
                }
              >
                {e.description ? <p className="border-b px-5 py-3 text-sm text-muted-foreground">{e.description}</p> : null}

                <div className="grid gap-3 border-b px-5 py-4 sm:grid-cols-3">
                  <div className="rounded-xl border p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Questions</p>
                    <p className="mt-0.5 text-lg font-extrabold">{qs.length}</p>
                  </div>
                  <div className="rounded-xl border p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Submissions</p>
                    <p className="mt-0.5 text-lg font-extrabold">{submitted.length}</p>
                  </div>
                  <div className="rounded-xl border p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Class average</p>
                    <p className="mt-0.5 text-lg font-extrabold">{avg !== null ? `${avg} marks` : "—"}</p>
                  </div>
                </div>

                {qs.length === 0 ? (
                  <p className="px-5 py-6 text-center text-sm text-muted-foreground">No questions yet. Add your first question below.</p>
                ) : (
                  <ol className="divide-y">
                    {qs.map((q, idx) => (
                      <li key={q.id} className="px-5 py-4">
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-sm font-semibold"><span className="mr-1.5 text-muted-foreground">{idx + 1}.</span>{q.prompt}</p>
                          <Pill tone="slate">{q.marks} mark{q.marks === 1 ? "" : "s"}</Pill>
                        </div>
                        {q.optionsJson.length ? (
                          <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                            {q.optionsJson.map((o, i) => (
                              <li key={i} className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${o === q.answer ? "border-primary bg-lightgreen-100 font-semibold" : ""}`}>
                                {o === q.answer ? <CheckCircle2 className="h-3.5 w-3.5 text-primary" /> : <span className="inline-block h-3.5 w-3.5 rounded-full border" />}
                                {o}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="mt-1.5 text-xs text-muted-foreground">Expected answer: <strong className="text-foreground">{q.answer}</strong></p>
                        )}
                      </li>
                    ))}
                  </ol>
                )}

                {submitted.length ? (
                  <div className="border-t px-5 py-4">
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground"><Users className="h-3.5 w-3.5" /> Submitted attempts</p>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[480px] text-left text-xs">
                        <thead>
                          <tr className="text-[10px] uppercase tracking-wider text-muted-foreground">
                            <th className="py-1.5 pr-4">Student</th>
                            <th className="py-1.5 pr-4">Score</th>
                            <th className="py-1.5 pr-4">Percentage</th>
                            <th className="py-1.5">Submitted</th>
                          </tr>
                        </thead>
                        <tbody>
                          {submitted.map(({ att: a, firstName, lastName }) => (
                            <tr key={a.id} className="border-t">
                              <td className="py-2 pr-4 font-semibold">{lastName} {firstName}</td>
                              <td className="py-2 pr-4 font-semibold">{a.score ?? 0} / {a.totalMarks}</td>
                              <td className="py-2 pr-4">{a.totalMarks ? Math.round(((a.score ?? 0) / a.totalMarks) * 100) : 0}%</td>
                              <td className="py-2 text-muted-foreground">{a.submittedAt ? formatDateTime(a.submittedAt) : "—"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : null}

                {canManage ? (
                  <div className="border-t p-5">
                    <Collapsible summary={<span className="inline-flex items-center gap-2"><Plus className="h-4 w-4" /> Add a question</span>} tone="plain">
                      <ActionForm action={addExamQuestionAction} resetOnSuccess>
                        <input type="hidden" name="slug" value={slug} />
                        <input type="hidden" name="examId" value={e.id} />
                        <div className="grid gap-4 sm:grid-cols-4">
                          <Field label="Question type" required>
                            <Select name="type" defaultValue="mcq">
                              <option value="mcq">Multiple choice (A–D)</option>
                              <option value="true_false">True / False</option>
                              <option value="short">Short answer</option>
                              <option value="fill_blank">Fill in the blank</option>
                              <option value="essay">Essay (manual marking)</option>
                            </Select>
                          </Field>
                          <Field label="Marks" required><Input type="number" name="marks" min={1} max={100} defaultValue={1} required /></Field>
                          <Field label="Question" required className="sm:col-span-2"><Textarea name="prompt" rows={2} required placeholder="What is the value of 7 × 8?" /></Field>
                        </div>
                        <div className="grid gap-4 sm:grid-cols-4">
                          <Field label="Option A"><Input name="optionA" placeholder="54" /></Field>
                          <Field label="Option B"><Input name="optionB" placeholder="56" /></Field>
                          <Field label="Option C"><Input name="optionC" placeholder="64" /></Field>
                          <Field label="Option D"><Input name="optionD" placeholder="58" /></Field>
                        </div>
                        <Field label="Correct answer / marking guide" required hint="For MCQ enter the letter A, B, C or D. For true/false enter True or False. For short answer / fill in the blank enter the exact expected answer. For essay, provide the marking guide or key points.">
                          <Input name="answer" required placeholder="B" />
                        </Field>
                        <Field label="Explanation / marking notes (optional)">
                          <Textarea name="explanation" rows={2} placeholder="Why is this the answer? Shared after marking." />
                        </Field>
                        <input type="hidden" name="difficulty" value="easy" />
                        <SubmitButton variant="brand">Add question</SubmitButton>
                      </ActionForm>
                    </Collapsible>
                  </div>
                ) : null}
              </Panel>
            );
          })}
        </div>
      )}
    </div>
  );
}
