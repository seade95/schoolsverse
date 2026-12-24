import { and, asc, eq, ne } from "drizzle-orm";
import { CheckCircle2, Clock, ClipboardList, FileUp, Send } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { currentStudent } from "@/lib/portal-data";
import { submitAssignmentAction } from "@/actions/learning";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Field, Input, Textarea } from "@/components/ui/fields";
import { PageHeader } from "@/components/ui/misc";
import { Panel, Pill } from "@/components/portal/ui";
import { signedUrl } from "@/lib/storage";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

type SubmissionView = typeof s.assignmentSubmissions.$inferSelect & {
  files: { name: string; url: string | null }[];
};

export default async function StudentAssignmentsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, "student");
  const db = await getDb();
  const schoolId = ctx.school.id;
  const student = await currentStudent(ctx);

  if (!student) {
    return (
      <div className="space-y-6">
        <PageHeader title="Assignments" />
        <Panel><p className="px-5 py-10 text-center text-sm text-muted-foreground">Your student profile is not linked yet. Contact the school office.</p></Panel>
      </div>
    );
  }

  const [assignments, submissions] = await Promise.all([
    student.armId
      ? db
          .select({ a: s.assignments, subjectName: s.subjects.name, subjectCode: s.subjects.code, teacherFirst: s.staff.firstName, teacherLast: s.staff.lastName })
          .from(s.assignments)
          .innerJoin(s.subjects, eq(s.subjects.id, s.assignments.subjectId))
          .leftJoin(s.staff, eq(s.staff.id, s.assignments.teacherId))
          .where(and(eq(s.assignments.schoolId, schoolId), eq(s.assignments.armId, student.armId), ne(s.assignments.visibility, "draft")))
          .orderBy(asc(s.assignments.dueAt))
      : Promise.resolve([]),
    db
      .select()
      .from(s.assignmentSubmissions)
      .where(and(eq(s.assignmentSubmissions.schoolId, schoolId), eq(s.assignmentSubmissions.studentId, student.id))),
  ]);

  const subByAssignment = new Map<string, SubmissionView>();
  for (const sub of submissions) {
    const storedFiles = sub.filesJson?.length
      ? sub.filesJson
      : sub.fileKey
        ? [{ key: sub.fileKey, name: sub.fileName ?? "Submitted file" }]
        : [];
    const files: { name: string; url: string | null }[] = [];
    for (const f of storedFiles) {
      files.push({ name: f.name, url: await signedUrl(f.key, 3600) });
    }
    subByAssignment.set(sub.assignmentId, { ...sub, files });
  }

  const ordered = [...assignments].sort((x, y) => {
    const xs = subByAssignment.get(x.a.id);
    const ys = subByAssignment.get(y.a.id);
    const xDone = xs && xs.score !== null ? 2 : xs ? 1 : 0;
    const yDone = ys && ys.score !== null ? 2 : ys ? 1 : 0;
    if (xDone !== yDone) return xDone - yDone;
    return new Date(x.a.dueAt).getTime() - new Date(y.a.dueAt).getTime();
  });
  const pending = ordered.filter((x) => !subByAssignment.get(x.a.id));
  const submitted = ordered.filter((x) => {
    const sub = subByAssignment.get(x.a.id);
    return sub && sub.score === null;
  });
  const graded = ordered.filter((x) => {
    const sub = subByAssignment.get(x.a.id);
    return sub && sub.score !== null;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="My assignments"
        description={pending.length > 0 ? `${pending.length} to do` : submitted.length > 0 ? `${submitted.length} awaiting grading` : `${graded.length} graded`}
      />

      {assignments.length === 0 ? (
        <Panel><p className="px-5 py-10 text-center text-sm text-muted-foreground">No assignments have been posted for your class yet. Check back soon.</p></Panel>
      ) : (
        <>
          {pending.length > 0 ? (
            <section className="space-y-4">
              <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-muted-foreground"><Clock className="h-4 w-4" /> To do</h2>
              {pending.map(({ a, subjectName, teacherFirst, teacherLast }) => {
                const overdue = new Date(a.dueAt).getTime() < Date.now();
                const isUploadType = a.assignmentType === "upload";
                return (
                  <Panel
                    key={a.id}
                    title={<span className="inline-flex flex-wrap items-center gap-2"><ClipboardList className="h-4 w-4 text-[rgb(var(--brand))]" /> {a.title}</span>}
                    description={`${subjectName}${teacherFirst ? ` · ${teacherLast} ${teacherFirst}` : ""} · due ${formatDateTime(a.dueAt)} · max ${a.maxScore} marks ${overdue ? "<span class='text-red-600 font-semibold'>Overdue</span>" : ""}`}
                    actions={<Pill tone={overdue ? "red" : "amber"}>{overdue ? "Overdue" : "Due"}</Pill>}
                  >
                    {a.description ? <p className="whitespace-pre-line border-b px-5 py-3 text-sm text-muted-foreground">{a.description}</p> : null}
                    <div className="p-5">
                      {isUploadType ? (
                        <ActionForm action={submitAssignmentAction}>
                          <input type="hidden" name="slug" value={slug} />
                          <input type="hidden" name="assignmentId" value={a.id} />
                          <Field label="Upload your work" required hint="Choose 1–10 files. PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, CSV, TXT, JPG or PNG. Maximum 20 MB each.">
                            <Input type="file" name="files" multiple required accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt,.jpg,.jpeg,.png" />
                          </Field>
                          <SubmitButton variant="brand"><FileUp /> Upload assignment</SubmitButton>
                        </ActionForm>
                      ) : (
                        <ActionForm action={submitAssignmentAction}>
                          <input type="hidden" name="slug" value={slug} />
                          <input type="hidden" name="assignmentId" value={a.id} />
                          <Field label="Your answer" required hint="Type your answer. You can edit and resubmit any time before your teacher grades it.">
                            <Textarea name="content" rows={5} required placeholder="Write your answer here…" />
                          </Field>
                          <SubmitButton variant="brand"><Send /> Submit assignment</SubmitButton>
                        </ActionForm>
                      )}
                    </div>
                  </Panel>
                );
              })}
            </section>
          ) : null}

          {submitted.length > 0 ? (
            <section className="space-y-4">
              <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-muted-foreground"><Send className="h-4 w-4" /> Submitted — awaiting grading</h2>
              {submitted.map(({ a, subjectName }) => {
                const sub = subByAssignment.get(a.id)!;
                const isUploadType = a.assignmentType === "upload";
                return (
                  <Panel key={a.id} title={a.title} description={`${subjectName} · submitted ${formatDateTime(sub.submittedAt)} · ${a.maxScore} marks`} actions={<Pill tone="blue">Awaiting grade</Pill>}>
                    <div className="p-5">
                      {isUploadType ? (
                        <div className="space-y-4">
                          <div className="rounded-xl border border-lightgreen-300 bg-lightgreen-50 p-3 text-sm">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-primary">Your submitted {sub.files.length === 1 ? "file" : "files"}</p>
                            {sub.files.length ? (
                              <ul className="mt-1 space-y-1">
                                {sub.files.map((f, i) => (
                                  <li key={i} className="whitespace-pre-line">
                                    {f.url ? (
                                      <a href={f.url} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                                        {f.name}
                                      </a>
                                    ) : (
                                      <span>{f.name}</span>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <p className="mt-1 text-muted-foreground">No files submitted yet.</p>
                            )}
                          </div>
                          <details open>
                            <summary className="cursor-pointer list-none text-xs font-bold text-[rgb(var(--brand))]">Replace my uploaded files</summary>
                            <div className="pt-3">
                              <ActionForm action={submitAssignmentAction}>
                                <input type="hidden" name="slug" value={slug} />
                                <input type="hidden" name="assignmentId" value={a.id} />
                                <Field label="Choose new files (1–10)" required>
                                  <Input type="file" name="files" multiple required accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt,.jpg,.jpeg,.png" />
                                </Field>
                                <SubmitButton variant="outline" size="sm">Replace files</SubmitButton>
                              </ActionForm>
                            </div>
                          </details>
                        </div>
                      ) : (
                        <details>
                          <summary className="cursor-pointer list-none text-xs font-bold text-[rgb(var(--brand))]">View or edit my submission</summary>
                          <div className="pt-3">
                            <ActionForm action={submitAssignmentAction}>
                              <input type="hidden" name="slug" value={slug} />
                              <input type="hidden" name="assignmentId" value={a.id} />
                              <Field label="Your answer" required><Textarea name="content" rows={4} defaultValue={sub.content} required /></Field>
                              <SubmitButton variant="outline" size="sm">Update submission</SubmitButton>
                            </ActionForm>
                          </div>
                        </details>
                      )}
                    </div>
                  </Panel>
                );
              })}
            </section>
          ) : null}

          {graded.length > 0 ? (
            <section className="space-y-4">
              <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-muted-foreground"><CheckCircle2 className="h-4 w-4" /> Graded</h2>
              {graded.map(({ a, subjectName }) => {
                const sub = subByAssignment.get(a.id)!;
                const pct = a.maxScore ? Math.round(((sub.score ?? 0) / a.maxScore) * 100) : 0;
                return (
                  <Panel key={a.id} title={a.title} description={`${subjectName} · submitted ${formatDateTime(sub.submittedAt)}`} actions={<Pill tone={pct >= 70 ? "green" : pct >= 50 ? "amber" : "red"}>{sub.score} / {a.maxScore} ({pct}%)</Pill>}>
                    <div className="space-y-3 p-5">
                      {sub.feedback ? (
                        <div className="rounded-xl border border-lightgreen-300 bg-lightgreen-50 p-3 text-sm">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-primary">Teacher&apos;s feedback</p>
                          <p className="mt-1 whitespace-pre-line">{sub.feedback}</p>
                        </div>
                      ) : null}
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">My submission</p>
                        {sub.files.length ? (
                          <ul className="mt-1 space-y-1 rounded-xl bg-milk-deep/50 p-3 text-sm">
                            {sub.files.map((f, i) => (
                              <li key={i} className="whitespace-pre-line">
                                {f.url ? (
                                  <a href={f.url} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                                    {f.name}
                                  </a>
                                ) : (
                                  f.name
                                )}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="mt-1 whitespace-pre-line rounded-xl bg-milk-deep/50 p-3 text-sm">{sub.content || "—"}</p>
                        )}
                        {sub.score !== null && <p className="mt-1 text-[10px] font-semibold">Score: {sub.score} / {a.maxScore}</p>}
                      </div>
                    </div>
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
