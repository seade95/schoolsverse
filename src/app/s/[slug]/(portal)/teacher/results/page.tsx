import { and, asc, eq } from "drizzle-orm";
import { Award, Info, Save, Send } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { loadTeacherData } from "@/lib/teacher-queries";
import { listTerms } from "@/lib/school-queries";
import { gradingForLevel, LEVELS, type LevelKey } from "@/lib/levels";
import { saveScoresAction, resultWorkflowAction, saveRemarkAction } from "@/actions/results";
import { PageHeader } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/fields";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Panel, Pill, pretty } from "@/components/portal/ui";
import { InlineAction } from "@/components/portal/form-bits";

export const dynamic = "force-dynamic";

export default async function TeacherResultsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ pair?: string; arm?: string; subject?: string; term?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await requirePortal(slug, "teacher");
  const db = await getDb();
  const schoolId = ctx.school.id;
  const td = await loadTeacherData(ctx);
  const terms = await listTerms(db, schoolId);
  const term = terms.find((t) => t.id === sp.term) ?? terms.find((t) => t.isCurrent) ?? terms[0] ?? null;

  const pairs = td.pairs;
  const fromPairParam = (() => {
    if (sp.pair) {
      const [armId, subjectId] = sp.pair.split("|");
      const p = pairs.find((x) => x.armId === armId && x.subjectId === subjectId);
      if (p) return p;
    }
    if (sp.arm && sp.subject) return pairs.find((x) => x.armId === sp.arm && x.subjectId === sp.subject) ?? null;
    return null;
  })();
  const pair = fromPairParam ?? pairs[0] ?? null;

  const [students, existing, remarks] = pair
    ? await Promise.all([
        db
          .select({ id: s.students.id, admissionNumber: s.students.admissionNumber, firstName: s.students.firstName, lastName: s.students.lastName })
          .from(s.students)
          .where(and(eq(s.students.schoolId, schoolId), eq(s.students.armId, pair.armId), eq(s.students.status, "active")))
          .orderBy(asc(s.students.lastName), asc(s.students.firstName)),
        term
          ? db
              .select()
              .from(s.assessments)
              .where(and(eq(s.assessments.schoolId, schoolId), eq(s.assessments.termId, term.id), eq(s.assessments.subjectId, pair.subjectId), eq(s.assessments.armId, pair.armId)))
          : Promise.resolve([]),
        term
          ? db.select().from(s.resultRemarks).where(and(eq(s.resultRemarks.schoolId, schoolId), eq(s.resultRemarks.termId, term.id), eq(s.resultRemarks.armId, pair.armId)))
          : Promise.resolve([]),
      ])
    : [[], [], []];

  const scoresByStudent = new Map(existing.map((a) => [a.studentId, a]));
  const remarkByStudent = new Map(remarks.map((r) => [r.studentId, r]));
  const weights = ctx.school.weightsJson ?? { ca1: 20, ca2: 20, exam: 60 };
  const mode = pair ? gradingForLevel(pair.level as LevelKey) : "primary";
  const locked = remarks.some((r) => r.status === "published" || r.status === "withheld");
  const submitted = remarks.length > 0 && remarks.every((r) => r.status === "submitted");
  const canSubmit = ctx.can("results:enter");
  const publishBlock = remarks.some((r) => r.status === "approved" || r.status === "published");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Results entry"
        description="Enter continuous assessment and exam scores. Totals and grades are calculated automatically using your school's grading scale."
        actions={
          pair && term && canSubmit && remarks.length ? (
            <InlineAction
              action={resultWorkflowAction}
              fields={{ slug, termId: term.id, armId: pair.armId, action: "submit" }}
              label={<><Send /> Submit sheets to admin</>}
              variant="brand"
              pendingText="Submitting…"
            />
          ) : null
        }
      />

      {pairs.length === 0 ? (
        <Panel><p className="px-5 py-10 text-center text-sm text-muted-foreground">You are not assigned to teach any subject yet. Contact the school admin.</p></Panel>
      ) : !term ? (
        <Panel><p className="px-5 py-10 text-center text-sm text-muted-foreground">No academic term has been created yet. The school admin must create a session in School settings.</p></Panel>
      ) : pair ? (
        <>
          <Panel>
            <form method="get" className="flex flex-col gap-3 p-4 lg:flex-row lg:items-end">
              <Field label="Class & subject" className="flex-1">
                <Select name="pair" defaultValue={`${pair.armId}|${pair.subjectId}`}>
                  {pairs.map((p) => (
                    <option key={`${p.armId}|${p.subjectId}`} value={`${p.armId}|${p.subjectId}`}>
                      {p.armLabel} — {p.subjectName}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Term" className="lg:w-72">
                <Select name="term" defaultValue={term.id}>
                  {terms.map((t) => (
                    <option key={t.id} value={t.id}>{t.label}{t.isCurrent ? " (current)" : ""}</option>
                  ))}
                </Select>
              </Field>
              <Button type="submit" variant="secondary">Load sheet</Button>
            </form>
          </Panel>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Pill tone="brand">{pair.armLabel} — {pair.subjectName}</Pill>
            <Pill tone="slate">{term.label}</Pill>
            <Pill tone={mode === "waec" ? "violet" : mode === "primary" ? "blue" : "green"}>
              {mode === "waec" ? "WAEC A1–F9" : mode === "primary" ? "Primary A–F" : "Developmental ratings"}
            </Pill>
            <Pill tone="slate">CA1 {weights.ca1} · CA2 {weights.ca2} · Exam {weights.exam}</Pill>
            {locked ? <Pill tone="red">Published — locked</Pill> : submitted ? <Pill tone="blue">Submitted to admin</Pill> : publishBlock ? <Pill tone="green">Approved</Pill> : remarks.length ? <Pill tone="amber">Draft</Pill> : null}
          </div>

          {students.length === 0 ? (
            <Panel><p className="px-5 py-10 text-center text-sm text-muted-foreground">There are no active students in {pair.armLabel} yet.</p></Panel>
          ) : (
            <Panel
              title={`Score sheet · ${students.length} student${students.length === 1 ? "" : "s"}`}
              description={locked ? "This class result has been published or withheld and can no longer be edited." : `Enter scores out of ${weights.ca1}, ${weights.ca2} and ${weights.exam}. Leave a row blank if the student was not assessed.`}
            >
              <ActionForm action={saveScoresAction} className="p-0">
                <input type="hidden" name="slug" value={slug} />
                <input type="hidden" name="termId" value={term.id} />
                <input type="hidden" name="armId" value={pair.armId} />
                <input type="hidden" name="subjectId" value={pair.subjectId} />
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[820px] text-left text-sm">
                    <thead>
                      <tr className="bg-muted/50 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                        <th className="px-4 py-2.5">#</th>
                        <th className="px-4 py-2.5">Student</th>
                        <th className="px-4 py-2.5 text-center">CA1 (/{weights.ca1})</th>
                        <th className="px-4 py-2.5 text-center">CA2 (/{weights.ca2})</th>
                        <th className="px-4 py-2.5 text-center">Exam (/{weights.exam})</th>
                        <th className="px-4 py-2.5 text-center">Total</th>
                        <th className="px-4 py-2.5 text-center">Grade</th>
                        <th className="px-4 py-2.5">Remark</th>
                      </tr>
                    </thead>
                    <tbody>
                      {students.map((st, i) => {
                        const sc = scoresByStudent.get(st.id);
                        const rm = remarkByStudent.get(st.id);
                        const rowLocked = locked || rm?.status === "published" || rm?.status === "withheld";
                        const cell = (name: string, max: number, val: number | null | undefined) => (
                          <td className="px-4 py-2.5 text-center">
                            {rowLocked ? (
                              <span className="font-semibold">{val ?? "—"}</span>
                            ) : (
                              <input
                                type="number"
                                name={name}
                                min={0}
                                max={max}
                                defaultValue={val ?? ""}
                                aria-label={`${name} for ${st.firstName} ${st.lastName}`}
                                className="h-9 w-20 rounded-lg border bg-background px-2 text-center text-sm outline-none focus:border-[hsl(var(--brand))] focus:ring-2 focus:ring-[hsl(var(--brand)/0.2)]"
                              />
                            )}
                          </td>
                        );
                        return (
                          <tr key={st.id} className="border-t">
                            <td className="px-4 py-2.5 text-xs text-muted-foreground">{i + 1}</td>
                            <td className="px-4 py-2.5">
                              <p className="font-semibold">{st.lastName} {st.firstName}</p>
                              <p className="font-mono text-[11px] text-muted-foreground">{st.admissionNumber}</p>
                            </td>
                            {cell(`ca1_${st.id}`, weights.ca1, sc?.ca1)}
                            {cell(`ca2_${st.id}`, weights.ca2, sc?.ca2)}
                            {cell(`exam_${st.id}`, weights.exam, sc?.exam)}
                            <td className="px-4 py-2.5 text-center font-bold">{sc?.total ?? "—"}</td>
                            <td className="px-4 py-2.5 text-center">
                              {sc ? <Pill tone={mode === "developmental" ? "violet" : (sc.grade || "").startsWith("A") || (sc.grade || "").startsWith("B") ? "green" : (sc.grade || "").startsWith("F") ? "red" : "amber"}>{sc.grade || sc.remark || "—"}</Pill> : <span className="text-muted-foreground">—</span>}
                            </td>
                            <td className="px-4 py-2.5">
                              <details>
                                <summary className="cursor-pointer list-none text-xs font-semibold text-[hsl(var(--brand))]">{rm ? pretty(rm.status) : "Add comment"}</summary>
                                <div className="pt-2">
                                  <ActionForm action={saveRemarkAction} className="min-w-[220px] space-y-2">
                                    <input type="hidden" name="slug" value={slug} />
                                    <input type="hidden" name="termId" value={term.id} />
                                    <input type="hidden" name="studentId" value={st.id} />
                                    <Field label="Teacher's comment">
                                      <Textarea name="teacherComment" rows={2} defaultValue={rm?.teacherComment ?? ""} placeholder="A short comment on this student's performance…" />
                                    </Field>
                                    <div className="grid grid-cols-2 gap-2">
                                      <Field label="Days present"><Input type="number" name="attendancePresent" min={0} defaultValue={rm?.attendancePresent ?? 0} /></Field>
                                      <Field label="Days opened"><Input type="number" name="attendanceTotal" min={0} defaultValue={rm?.attendanceTotal ?? 0} /></Field>
                                    </div>
                                    <SubmitButton size="sm" variant="outline">Save comment</SubmitButton>
                                  </ActionForm>
                                </div>
                              </details>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {locked ? (
                  <div className="flex items-center gap-2 border-t p-4 text-xs text-muted-foreground"><Info className="h-4 w-4" /> Scores are locked because results have been published or withheld.</div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t p-4">
                    <p className="text-xs text-muted-foreground">Saving recalculates totals, grades and the student&apos;s result sheet status (draft).</p>
                    <SubmitButton variant="brand"><Save /> Save score sheet</SubmitButton>
                  </div>
                )}
              </ActionForm>
            </Panel>
          )}

          <div className="flex items-start gap-2 rounded-2xl border bg-muted/30 p-4 text-xs text-muted-foreground">
            <Award className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              {mode === "waec"
                ? `${LEVELS[pair.level as LevelKey]?.label}: WAEC 9-point scale (A1–F9). Total = CA1 + CA2 + Exam.`
                : mode === "primary"
                  ? `${LEVELS[pair.level as LevelKey]?.label}: Primary A–F scale. Total = CA1 + CA2 + Exam.`
                  : `${LEVELS[pair.level as LevelKey]?.label}: Early-years developmental ratings (no letter grades).`}{" "}
              Submit the sheet when complete so the principal can review and publish report cards.
            </p>
          </div>
          <p className="text-xs text-muted-foreground">
            Sheet status: {remarks.length} result sheet{remarks.length === 1 ? "" : "s"} — {remarks.filter((r) => r.status === "draft").length} draft, {remarks.filter((r) => r.status === "submitted").length} submitted, {remarks.filter((r) => r.status === "approved").length} approved, {remarks.filter((r) => r.status === "published" || r.status === "withheld").length} published/withheld.
          </p>
        </>
      ) : null}
    </div>
  );
}
