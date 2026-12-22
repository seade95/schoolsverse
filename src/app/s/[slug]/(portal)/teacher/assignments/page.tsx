import Link from "next/link";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { ArrowRight, BookOpen, Calendar, CalendarDays, CheckCircle2, ClipboardList, FileText, FolderOpen, HeartPulse, Library, LogOut, Magnet, MapPin, Palette, Package, Plus, Shield, Users } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { loadTeacherData } from "@/lib/teacher-queries";
import { activeTerm } from "@/lib/school-queries";
import { createAssignmentAction, gradeSubmissionAction, submitAssignmentAction } from "@/actions/learning";
import { PageHeader, StatCard } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Panel, Pill, Table, TableWrap, Td, Th, Tr, EmptyRow } from "@/components/portal/ui";
import { formatDate, formatDateTime } from "@/lib/utils";
import { useReducedMotion } from "react";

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

  // Build lookup maps for assignment details and submissions
  const assignSubMap: Record<string, { submissionCount: number; gradedCount: number; overdue: boolean }> = {};
  const assignmentIds = assignments.map((x) => x.a.id);
  if (assignmentIds.length) {
    const subs = await db.select({ sub: s.assignmentSubmissions, studentId: s.students.id }).from(s.assignmentSubmissions).where(and(eq(s.assignmentSubmissions.schoolId, schoolId), inArray(s.assignmentSubmissions.assignmentId, assignmentIds))).orderBy(asc(s.assignmentSubmissions.submittedAt));
    const subStudMap: Record<string, string[]> = {};
    for (const sub of subs) {
      subStudMap[sub.sub.assignmentId] = subStudMap[sub.sub.assignmentId] ?? [];
      subStudMap[sub.sub.assignmentId].push(sub.sub.studentId);
    }
    for (const a of assignments) {
      const subIds = subStudMap[a.a.id] ?? [];
      const graded = ids.length ? subs.filter((s) => s.sub.score !== null && s.sub.assignmentId === a.a.id).length : 0;
      const overdue = a.a.dueAt && new Date(a.a.dueAt).getTime() < Date.now();
      assignSubMap[a.a.id] = { submissionCount: subIds.length, gradedCount: graded, overdue: overdue };
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={"Assignments"}
        description={`${assignments.length} assignment${assignments.length === 1 ? "" : "s"} · ${td.pairs.length} class arm${td.pairs.length === 1 ? "" : "s"} · ${td.pairs.length} subject${td.pairs.length === 1 ? "" : "s"}`}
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
              <Field label="Instructions"><Textarea name="description" rows={3} placeholder="Explain what students should do, any pages to read and how they should submit." /></Field>
              <Field label="Late submission">
                <div className="flex items-center gap-2">
                  <input type="checkbox" name="allowResubmission" defaultChecked={false} className="h-4 w-4 rounded border" />
                  <span className="text-sm text-muted-foreground">Allow resubmission after due date</span>
                </div>
              </Field>
              <Field label="Late penalty">
                <Input type="number" name="latePenaltyPercent" min={0} max={100} defaultValue={0} className="h-9 w-20" />%
              </Field>
              <Field label="Visibility">
                <Select name="visibility" defaultValue="draft">
                  <option value="draft">Draft (teacher only)</option>
                  <option value="scheduled">Scheduled (students see on due date)</option>
                  <option value="published">Published (students can submit now)</option>
                </Select>
              </Field>
            </div>
            <SubmitButton variant="brand">Publish assignment</SubmitButton>
            <p className="text-xs text-muted-foreground">Students in the selected class arm get an instant notification and can submit their work online.</p>
          </ActionForm>
        </Collapsible>
      ) : arms.length ? (
        <Panel><p className="px-5 py-10 text-center text-sm text-muted-foreground">You have no assigned classes yet, so you cannot create assignments.</p></Panel>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {assignments.map(({ a, subjectName, className, armName }) => {
          const subInfo = assignSubMap[a.id] ?? { submissionCount: 0, gradedCount: 0, overdue: false };
          const overdue = subInfo.overdue;
          return (
            <Panel
              key={a.id}
              title={
                <span className="inline-flex flex-wrap items-center gap-2">
                  <ClipboardList className="h-4 w-4 text-[rgb(var(--brand))]" /> {a.title}
                </span>
              }
              description={`${subjectName} · ${className} ${armName} · due ${formatDateTime(a.dueAt)} · max ${a.maxScore} marks ${overdue ? "<span className='text-red-600 font-semibold'>Overdue</span>" : ""}`}
              actions={
                <>
                  {overdue ? <Pill tone="slate">Closed</Pill> : <Pill tone="blue">Open</Pill>}
                  <Pill tone={subInfo.gradedCount > 0 ? "green" : "amber"}>{subInfo.submissionCount} / ? submitted</Pill>
                </>
              }
            >
              {a.description ? <p className="whitespace-pre-line border-b px-5 py-3 text-sm text-muted-foreground">{a.description}</p> : null}
              {a.assignmentType === "cbt" ? (
                <div className="mt-3 p-3 bg-milk border rounded-xl">
                  <p className="text-xs text-muted-foreground">CBT assignment - students take this from their CBT portal.</p>
                </div>
              ) : null}
              {a.attachmentKey ? (
                <div className="mt-3 p-3 bg-milk border rounded-xl">
                  <p className="text-xs text-muted-foreground">Assignment has attached files. Students can download and submit files.</p>
                  {canManage && (
                    <button className="mt-2 text-[10px] text-primary hover:underline">Manage attachments</button>
                  )}
                </div>
              ) : null}
              {subInfo.submissionCount > 0 ? (
                <ul className="divide-y mt-3">
                  { /* Simplified submission list - full implementation would show each student's status */ }
                  <li className="px-3 py-2 text-xs text-muted-foreground">View submissions in the assignment detail</li>
                </ul>
              ) : (
                <p className="px-3 py-2 text-center text-sm text-muted-foreground">No submissions yet. Students will receive a notification and submit from their portal.</p>
              )}
            </Panel>
          );
        })}
      </div>
    </div>
  );
}