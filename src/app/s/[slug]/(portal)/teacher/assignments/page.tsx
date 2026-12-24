import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { CheckCircle2, ClipboardList, FileUp, Paperclip, Plus } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { loadTeacherData } from "@/lib/teacher-queries";
import { createAssignmentAction, gradeSubmissionAction } from "@/actions/learning";
import { PageHeader } from "@/components/ui/misc";
import { Field, Input, Select, Textarea } from "@/components/ui/fields";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Collapsible, Panel, Pill, Table, TableWrap, Td, Th, Tr, pretty } from "@/components/portal/ui";
import { signedUrl } from "@/lib/storage";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

type SubRow = {
  id: string;
  score: number | null;
  feedback: string;
  submittedAt: Date;
  content: string;
  files: { name: string; url: string | null }[];
  studentName: string;
  admissionNumber: string;
};

export default async function TeacherAssignmentsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, "teacher");
  const db = await getDb();
  const schoolId = ctx.school.id;
  const td = await loadTeacherData(ctx);
  const teacherId = td.staff?.id ?? ctx.user!.id;
  const canManage = ctx.can("assignments:manage");

  const arms = td.assignableArms;
  const subjects = Array.from(new Map(td.pairs.map((p) => [p.subjectId, { id: p.subjectId, name: p.subjectName, code: p.subjectCode }])).values());

  const assignments = await db
    .select({ a: s.assignments, subjectName: s.subjects.name, armName: s.arms.name, className: s.classes.name })
    .from(s.assignments)
    .innerJoin(s.subjects, eq(s.subjects.id, s.assignments.subjectId))
    .innerJoin(s.arms, eq(s.arms.id, s.assignments.armId))
    .innerJoin(s.classes, eq(s.classes.id, s.arms.classId))
    .where(and(eq(s.assignments.schoolId, schoolId), eq(s.assignments.teacherId, teacherId)))
    .orderBy(desc(s.assignments.dueAt))
    .limit(50);

  const assignmentIds = assignments.map((x) => x.a.id);
  const rawSubs = assignmentIds.length
    ? await db
        .select({
          sub: s.assignmentSubmissions,
          firstName: s.students.firstName,
          lastName: s.students.lastName,
          admissionNumber: s.students.admissionNumber,
        })
        .from(s.assignmentSubmissions)
        .innerJoin(s.students, eq(s.students.id, s.assignmentSubmissions.studentId))
        .where(and(eq(s.assignmentSubmissions.schoolId, schoolId), inArray(s.assignmentSubmissions.assignmentId, assignmentIds)))
        .orderBy(asc(s.students.lastName), asc(s.students.firstName))
    : [];

  const subsByAssignment = new Map<string, SubRow[]>();
  for (const row of rawSubs) {
    const storedFiles = row.sub.filesJson?.length
      ? row.sub.filesJson
      : row.sub.fileKey
        ? [{ key: row.sub.fileKey, name: row.sub.fileName ?? "Submitted file" }]
        : [];
    const files: { name: string; url: string | null }[] = [];
    for (const f of storedFiles) {
      files.push({ name: f.name, url: await signedUrl(f.key, 3600) });
    }
    const list = subsByAssignment.get(row.sub.assignmentId) ?? [];
    list.push({
      id: row.sub.id,
      score: row.sub.score,
      feedback: row.sub.feedback,
      submittedAt: row.sub.submittedAt,
      content: row.sub.content,
      files,
      studentName: `${row.lastName} ${row.firstName}`,
      admissionNumber: row.admissionNumber,
    });
    subsByAssignment.set(row.sub.assignmentId, list);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assignments"
        description={`${assignments.length} assignment${assignments.length === 1 ? "" : "s"} · ${rawSubs.length} submission${rawSubs.length === 1 ? "" : "s"} · ${rawSubs.filter((r) => r.sub.score !== null).length} graded`}
      />

      {canManage && arms.length && subjects.length ? (
        <Collapsible summary={<span className="inline-flex items-center gap-2"><Plus className="h-4 w-4" /> Create an assignment</span>} open={assignments.length === 0}>
          <ActionForm action={createAssignmentAction} resetOnSuccess>
            <input type="hidden" name="slug" value={slug} />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Class arm" required>
                <Select name="armId" required>
                  {arms.map((a) => (
                    <option key={a.id} value={a.id}>{a.label}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Subject" required>
                <Select name="subjectId" required>
                  {subjects.map((x) => (
                    <option key={x.id} value={x.id}>{x.name}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Assignment type" className="lg:col-span-2">
                <Select name="assignmentType" defaultValue="written">
                  <option value="written">Written (typed response)</option>
                  <option value="upload">Upload (file submission)</option>
                  <option value="cbt">CBT exam</option>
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
              <Field label="Instructions" className="sm:col-span-2 lg:col-span-4">
                <Textarea name="description" rows={3} placeholder="Explain what students should do, any pages to read and how they should submit." />
              </Field>
              <Field label="Late submission">
                <div className="flex items-center gap-2">
                  <input type="checkbox" name="allowResubmission" className="h-4 w-4 rounded border" />
                  <span className="text-sm text-muted-foreground">Allow resubmission after due date</span>
                </div>
              </Field>
              <Field label="Late penalty">
                <Input type="number" name="latePenaltyPercent" min={0} max={100} defaultValue={0} className="h-9 w-20" />
              </Field>
              <Field label="Visibility" className="lg:col-span-2">
                <Select name="visibility" defaultValue="published">
                  <option value="published">Published (students can submit now)</option>
                  <option value="scheduled">Scheduled (visible on due date)</option>
                  <option value="draft">Draft (teacher only)</option>
                </Select>
              </Field>
            </div>
            <SubmitButton variant="brand">Create assignment</SubmitButton>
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
            const subs = subsByAssignment.get(a.id) ?? [];
            const gradedCount = subs.filter((x) => x.score !== null).length;
            const overdue = new Date(a.dueAt).getTime() < Date.now();
            return (
              <Panel
                key={a.id}
                title={
                  <span className="inline-flex flex-wrap items-center gap-2">
                    {a.assignmentType === "upload" ? <FileUp className="h-4 w-4 text-[rgb(var(--brand))]" /> : <ClipboardList className="h-4 w-4 text-[rgb(var(--brand))]" />}
                    {a.title}
                  </span>
                }
                description={`${subjectName} · ${className} ${armName} · due ${formatDateTime(a.dueAt)} · max ${a.maxScore} marks`}
                actions={
                  <>
                    <Pill tone="slate">{pretty(a.assignmentType)}</Pill>
                    <Pill tone={a.visibility === "published" ? "green" : a.visibility === "scheduled" ? "blue" : "amber"}>{pretty(a.visibility)}</Pill>
                    {overdue ? <Pill tone="slate">Closed</Pill> : <Pill tone="blue">Open</Pill>}
                    <Pill tone={gradedCount > 0 ? "green" : "amber"}>{subs.length} submitted · {gradedCount} graded</Pill>
                  </>
                }
              >
                {a.description ? <p className="whitespace-pre-line border-b px-5 py-3 text-sm text-muted-foreground">{a.description}</p> : null}

                {subs.length === 0 ? (
                  <p className="px-5 py-6 text-center text-sm text-muted-foreground">No submissions yet. Students will receive a notification and submit from their portal.</p>
                ) : (
                  <TableWrap>
                    <Table>
                      <thead>
                        <tr>
                          <Th>Student</Th>
                          <Th>Submitted</Th>
                          <Th>Work</Th>
                          <Th>Score</Th>
                          <Th>Feedback / grade</Th>
                        </tr>
                      </thead>
                      <tbody>
                        {subs.map((sub) => (
                          <Tr key={sub.id}>
                            <Td>
                              <p className="font-semibold">{sub.studentName}</p>
                              <p className="text-xs text-muted-foreground">{sub.admissionNumber}</p>
                            </Td>
                            <Td className="text-xs text-muted-foreground">{formatDateTime(sub.submittedAt)}</Td>
                            <Td>
                              {sub.files.length ? (
                                <ul className="space-y-1">
                                  {sub.files.map((f, i) => (
                                    <li key={i}>
                                      {f.url ? (
                                        <a href={f.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                                          <Paperclip className="h-3.5 w-3.5 shrink-0" /> {f.name}
                                        </a>
                                      ) : (
                                        <span className="inline-flex items-center gap-1"><Paperclip className="h-3.5 w-3.5 shrink-0" /> {f.name}</span>
                                      )}
                                    </li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="max-w-xs whitespace-pre-line text-sm">{sub.content || "—"}</p>
                              )}
                            </Td>
                            <Td>
                              {sub.score !== null ? (
                                <span className="inline-flex items-center gap-1 font-semibold text-green-700"><CheckCircle2 className="h-3.5 w-3.5" /> {sub.score} / {a.maxScore}</span>
                              ) : (
                                <span className="text-xs text-muted-foreground">Not graded</span>
                              )}
                            </Td>
                            <Td>
                              {canManage ? (
                                <ActionForm action={gradeSubmissionAction} className="flex flex-wrap items-end gap-2 space-y-0">
                                  <input type="hidden" name="slug" value={slug} />
                                  <input type="hidden" name="submissionId" value={sub.id} />
                                  <Field label="Score" className="w-20">
                                    <Input type="number" name="score" min={0} max={a.maxScore} defaultValue={sub.score ?? ""} required className="h-9" />
                                  </Field>
                                  <Field label="Feedback" className="min-w-[180px] flex-1">
                                    <Input name="feedback" defaultValue={sub.feedback} maxLength={1000} className="h-9" placeholder="Optional feedback" />
                                  </Field>
                                  <SubmitButton size="sm" variant="brand">{sub.score !== null ? "Update" : "Grade"}</SubmitButton>
                                </ActionForm>
                              ) : (
                                <span className="text-xs text-muted-foreground">{sub.feedback || "—"}</span>
                              )}
                            </Td>
                          </Tr>
                        ))}
                      </tbody>
                    </Table>
                  </TableWrap>
                )}
              </Panel>
            );
          })}
        </div>
      )}
    </div>
  );
}
