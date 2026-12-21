import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { CheckCircle2, Clock, MonitorCheck, Send } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { currentStudent } from "@/lib/portal-data";
import { submitExamAttemptAction } from "@/actions/learning";
import { PageHeader } from "@/components/ui/misc";
import { Input, Field } from "@/components/ui/fields";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Collapsible, Panel, Pill } from "@/components/portal/ui";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function StudentCbtPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, "student");
  const db = await getDb();
  const schoolId = ctx.school.id;
  const student = await currentStudent(ctx);

  if (!student) {
    return (
      <div className="space-y-6">
        <PageHeader title="CBT exams" />
        <Panel><p className="px-5 py-10 text-center text-sm text-muted-foreground">Your student profile is not linked yet. Contact the school office.</p></Panel>
      </div>
    );
  }

  const exams = student.armId
    ? await db
        .select({ e: s.exams, subjectName: s.subjects.name, subjectCode: s.subjects.code })
        .from(s.exams)
        .innerJoin(s.subjects, eq(s.subjects.id, s.exams.subjectId))
        .where(and(eq(s.exams.schoolId, schoolId), eq(s.exams.armId, student.armId), eq(s.exams.status, "published")))
        .orderBy(desc(s.exams.createdAt))
    : [];
  const examIds = exams.map((x) => x.e.id);
  const [questions, attempts] = examIds.length
    ? await Promise.all([
        db.select().from(s.examQuestions).where(and(eq(s.examQuestions.schoolId, schoolId), inArray(s.examQuestions.examId, examIds))).orderBy(asc(s.examQuestions.sortOrder)),
        db.select().from(s.examAttempts).where(and(eq(s.examAttempts.schoolId, schoolId), eq(s.examAttempts.studentId, student.id))),
      ])
    : [[], []];

  const qByExam = new Map<string, typeof questions>();
  for (const q of questions) {
    const list = qByExam.get(q.examId) ?? [];
    list.push(q);
    qByExam.set(q.examId, list);
  }
  const attemptByExam = new Map(attempts.map((a) => [a.examId, a]));
  const completed = exams.filter(({ e }) => {
    const a = attemptByExam.get(e.id);
    return a && a.status !== "in_progress";
  });
  const open = exams.filter(({ e }) => {
    const a = attemptByExam.get(e.id);
    return !a || a.status === "in_progress";
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="CBT & quizzes"
        description={`${open.length} open exam${open.length === 1 ? "" : "s"} · ${completed.length} completed. Answers are marked instantly.`}
      />

      {exams.length === 0 ? (
        <Panel><p className="px-5 py-10 text-center text-sm text-muted-foreground">No computer-based tests are open for your class right now. When a teacher publishes one, it appears here.</p></Panel>
      ) : (
        <>
          {open.length > 0 ? (
            <section className="space-y-4">
              <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-muted-foreground"><Clock className="h-4 w-4" /> Available now</h2>
              {open.map(({ e, subjectName, subjectCode }) => {
                const qs = qByExam.get(e.id) ?? [];
                const totalMarks = qs.reduce((sum, q) => sum + q.marks, 0);
                return (
                  <Panel
                    key={e.id}
                    title={<span className="inline-flex flex-wrap items-center gap-2"><MonitorCheck className="h-4 w-4 text-[hsl(var(--brand))]" /> {e.title}</span>}
                    description={`${subjectName} (${subjectCode}) · ${e.durationMinutes} minutes · ${qs.length} question${qs.length === 1 ? "" : "s"} · ${totalMarks} marks`}
                    actions={<Pill tone="blue">Open</Pill>}
                  >
                    {e.description ? <p className="whitespace-pre-line border-b px-5 py-3 text-sm text-muted-foreground">{e.description}</p> : null}
                    {qs.length === 0 ? (
                      <p className="px-5 py-8 text-center text-sm text-muted-foreground">Your teacher is still adding questions to this exam. Check back shortly.</p>
                    ) : (
                      <div className="p-5">
                        <Collapsible summary={<span className="inline-flex items-center gap-2"><MonitorCheck className="h-4 w-4" /> Start exam</span>} open={false}>
                          <ActionForm action={submitExamAttemptAction}>
                            <input type="hidden" name="slug" value={slug} />
                            <input type="hidden" name="examId" value={e.id} />
                            <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
                              You can submit this exam once. Make sure you have answered every question before you press submit — you have {e.durationMinutes} minutes.
                            </p>
                            <ol className="space-y-4">
                              {qs.map((q, idx) => (
                                <li key={q.id} className="rounded-2xl border p-4">
                                  <div className="flex items-start justify-between gap-3">
                                    <p className="text-sm font-semibold"><span className="mr-1.5 text-muted-foreground">{idx + 1}.</span>{q.prompt}</p>
                                    <Pill tone="slate">{q.marks} mark{q.marks === 1 ? "" : "s"}</Pill>
                                  </div>
                                  {q.type === "short" ? (
                                    <Field label="Your answer" className="mt-3">
                                      <Input name={`q_${q.id}`} required autoComplete="off" placeholder="Type your answer" />
                                    </Field>
                                  ) : (
                                    <div className="mt-3 grid gap-2">
                                      {q.optionsJson.map((opt, i) => {
                                        const letter = String.fromCharCode(65 + i);
                                        return (
                                          <label key={i} className="flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-sm hover:bg-muted/40">
                                            <input type="radio" name={`q_${q.id}`} value={q.type === "true_false" ? opt : letter} required className="h-4 w-4 accent-[hsl(var(--brand))]" />
                                            <span className="font-semibold text-muted-foreground">{letter}.</span> {opt}
                                          </label>
                                        );
                                      })}
                                    </div>
                                  )}
                                </li>
                              ))}
                            </ol>
                            <SubmitButton variant="brand"><Send /> Submit exam</SubmitButton>
                          </ActionForm>
                        </Collapsible>
                      </div>
                    )}
                  </Panel>
                );
              })}
            </section>
          ) : null}

          {completed.length > 0 ? (
            <section className="space-y-4">
              <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-muted-foreground"><CheckCircle2 className="h-4 w-4" /> Completed</h2>
              {completed.map(({ e, subjectName }) => {
                const a = attemptByExam.get(e.id)!;
                const pct = a.totalMarks ? Math.round(((a.score ?? 0) / a.totalMarks) * 100) : 0;
                return (
                  <Panel
                    key={e.id}
                    title={e.title}
                    description={`${subjectName} · submitted ${a.submittedAt ? formatDateTime(a.submittedAt) : "—"}`}
                    actions={<Pill tone={pct >= 70 ? "green" : pct >= 50 ? "amber" : "red"}>{a.score ?? 0} / {a.totalMarks} ({pct}%)</Pill>}
                  >
                    <p className="px-5 py-4 text-sm text-muted-foreground">You scored <strong className="text-foreground">{a.score ?? 0}</strong> out of <strong className="text-foreground">{a.totalMarks}</strong> marks in this test. Submitted exams cannot be retaken.</p>
                  </Panel>
                );
              })}
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
