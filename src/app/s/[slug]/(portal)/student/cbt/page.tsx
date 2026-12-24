import Link from "next/link";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { ArrowLeft, Clock, MonitorCheck } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { currentStudent } from "@/lib/portal-data";
import { PageHeader } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Panel, Pill } from "@/components/portal/ui";
import { CbtRunner } from "@/components/portal/cbt-runner";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function StudentCbtPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ exam?: string; resume?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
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
  const [questions, attempts] = await Promise.all([
    examIds.length
      ? db.select().from(s.examQuestions).where(and(eq(s.examQuestions.schoolId, schoolId), inArray(s.examQuestions.examId, examIds))).orderBy(asc(s.examQuestions.sortOrder))
      : Promise.resolve([]),
    examIds.length
      ? db.select().from(s.examAttempts).where(and(eq(s.examAttempts.schoolId, schoolId), eq(s.examAttempts.studentId, student.id), inArray(s.examAttempts.examId, examIds)))
      : Promise.resolve([]),
  ]);

  const questionsByExam = new Map<string, typeof questions>();
  for (const q of questions) {
    const list = questionsByExam.get(q.examId) ?? [];
    list.push(q);
    questionsByExam.set(q.examId, list);
  }
  const attemptByExam = new Map(attempts.map((a) => [a.examId, a]));

  const activeExam = sp.exam ? exams.find((x) => x.e.id === sp.exam) : undefined;
  if (activeExam) {
    const { e, subjectName } = activeExam;
    const examQuestions = questionsByExam.get(e.id) ?? [];
    const attempt = attemptByExam.get(e.id);
    const alreadySubmitted = attempt && attempt.status !== "in_progress";

    return (
      <div className="space-y-5">
        <div>
          <Link href={`/s/${slug}/student/cbt`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to CBT exams
          </Link>
        </div>
        <PageHeader title={e.title} description={`${subjectName} · ${e.durationMinutes} minutes · ${examQuestions.length} question${examQuestions.length === 1 ? "" : "s"}`} />

        {alreadySubmitted ? (
          <Panel title={e.title} description="This exam has already been submitted.">
            <div className="space-y-2 px-5 py-8 text-center">
              <p className="text-3xl font-extrabold text-primary">{attempt.score ?? 0} / {attempt.totalMarks}</p>
              <p className="text-sm text-muted-foreground">
                Submitted {attempt.submittedAt ? formatDateTime(attempt.submittedAt) : "—"}.
              </p>
              <div className="pt-3">
                <Button asChild variant="outline"><Link href={`/s/${slug}/student/cbt`}>Return to my exams</Link></Button>
              </div>
            </div>
          </Panel>
        ) : examQuestions.length === 0 ? (
          <Panel><p className="px-5 py-10 text-center text-sm text-muted-foreground">This exam has no questions yet. Check back soon.</p></Panel>
        ) : (
          <CbtRunner
            slug={slug}
            exam={{ id: e.id, title: e.title, description: e.description, durationMinutes: e.durationMinutes }}
            questions={examQuestions.map((q) => ({
              id: q.id,
              type: q.type,
              prompt: q.prompt,
              options: q.optionsJson,
              marks: q.marks,
              imageUrl: q.imageUrl || undefined,
            }))}
            initialAnswers={(attempt?.answersJson as Record<string, string> | undefined) ?? {}}
            startedAt={attempt?.startedAt ? new Date(attempt.startedAt).getTime() : null}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="CBT & quizzes"
        description={exams.length > 0 ? `${exams.length} exam${exams.length === 1 ? "" : "s"} open for your class.` : "No computer-based tests are open for your class right now."}
      />

      {exams.length === 0 ? (
        <Panel><p className="px-5 py-10 text-center text-sm text-muted-foreground">No computer-based tests are open for your class right now. Check back soon.</p></Panel>
      ) : (
        <div className="space-y-4">
          {exams.map(({ e, subjectName, subjectCode }) => {
            const qs = questionsByExam.get(e.id) ?? [];
            const attempt = attemptByExam.get(e.id);
            const totalMarks = qs.reduce((sum, q) => sum + q.marks, 0);
            const inProgress = attempt?.status === "in_progress";
            const done = attempt && attempt.status !== "in_progress";
            return (
              <Panel
                key={e.id}
                title={<span className="inline-flex flex-wrap items-center gap-2"><MonitorCheck className="h-4 w-4 text-[rgb(var(--brand))]" /> {e.title}</span>}
                description={`${subjectName} (${subjectCode}) · ${e.durationMinutes} minutes · ${qs.length} question${qs.length === 1 ? "" : "s"} · ${totalMarks} marks`}
                actions={
                  done ? (
                    <Pill tone="green">{attempt.score ?? 0} / {attempt.totalMarks}</Pill>
                  ) : inProgress ? (
                    <Pill tone="amber">In progress</Pill>
                  ) : (
                    <Pill tone="blue">Not started</Pill>
                  )
                }
              >
                {e.description ? <p className="whitespace-pre-line border-b px-5 py-3 text-sm text-muted-foreground">{e.description}</p> : null}
                <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                  <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" />
                    {done
                      ? `Submitted ${attempt.submittedAt ? formatDateTime(attempt.submittedAt) : "—"}`
                      : inProgress
                        ? `Started ${formatDateTime(attempt.startedAt)} — resume to continue`
                        : qs.length === 0
                          ? "Questions are still being added by your teacher."
                          : "Your timer starts when you open the exam."}
                  </p>
                  {done ? null : qs.length === 0 ? null : (
                    <Button asChild variant="brand" size="sm">
                      <Link href={`/s/${slug}/student/cbt?exam=${e.id}`}>{inProgress ? "Resume exam" : "Start exam"}</Link>
                    </Button>
                  )}
                </div>
              </Panel>
            );
          })}
        </div>
      )}
    </div>
  );
}
