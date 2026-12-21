import { and, desc, eq, or } from "drizzle-orm";
import { NotebookPen, Plus } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { loadTeacherData } from "@/lib/teacher-queries";
import { saveLessonNoteAction, setLessonNoteStatusAction } from "@/actions/learning";
import { PageHeader } from "@/components/ui/misc";
import { Field, Input, Select, Textarea } from "@/components/ui/fields";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Collapsible, Panel, Pill, statusTone, pretty } from "@/components/portal/ui";
import { InlineAction } from "@/components/portal/form-bits";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function TeacherLessonNotesPage({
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
  const canManage = ctx.can("lesson_notes:manage");

  const pairs = td.pairs;
  const arms = td.assignableArms;
  const subjects = Array.from(new Map(pairs.map((p) => [p.subjectId, { id: p.subjectId, name: p.subjectName, code: p.subjectCode }])).values());

  const notes = await db
    .select({ n: s.lessonNotes, subjectName: s.subjects.name, armName: s.arms.name, className: s.classes.name })
    .from(s.lessonNotes)
    .innerJoin(s.subjects, eq(s.subjects.id, s.lessonNotes.subjectId))
    .innerJoin(s.arms, eq(s.arms.id, s.lessonNotes.armId))
    .innerJoin(s.classes, eq(s.classes.id, s.arms.classId))
    .where(and(eq(s.lessonNotes.schoolId, schoolId), or(eq(s.lessonNotes.teacherId, teacherId), eq(s.lessonNotes.teacherId, ctx.user!.id))!))
    .orderBy(desc(s.lessonNotes.updatedAt))
    .limit(80);

  const counts = { draft: notes.filter((x) => x.n.status === "draft").length, submitted: notes.filter((x) => x.n.status === "submitted").length, approved: notes.filter((x) => x.n.status === "approved").length };

  return (
    <div className="space-y-6">
      <PageHeader title="Lesson notes" description={`${notes.length} note${notes.length === 1 ? "" : "s"} · ${counts.draft} draft · ${counts.submitted} submitted for review · ${counts.approved} approved`} />

      {canManage && arms.length && subjects.length ? (
        <Collapsible summary={<span className="inline-flex items-center gap-2"><Plus className="h-4 w-4" /> Write a weekly lesson note</span>} open={notes.length === 0}>
          <ActionForm action={saveLessonNoteAction} resetOnSuccess>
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
              <Field label="Week" required>
                <Select name="week" defaultValue="1">
                  {Array.from({ length: 13 }, (_, i) => i + 1).map((w) => (
                    <option key={w} value={w}>Week {w}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Save as" required>
                <Select name="status" defaultValue="draft">
                  <option value="draft">Draft (private)</option>
                  <option value="submitted">Submit for review</option>
                </Select>
              </Field>
            </div>
            <Field label="Topic / title" required><Input name="title" required placeholder="Week 3 — Fractions, decimals and percentages" /></Field>
            <Field label="Lesson content" required hint="Objectives, teaching steps, activities, materials and evaluation.">
              <Textarea name="content" rows={7} required placeholder={"Learning objectives:\nBy the end of the lesson, students will be able to…\n\nTeaching steps:\n1. …\n\nEvaluation:\n…"} />
            </Field>
            <SubmitButton variant="brand">Save lesson note</SubmitButton>
          </ActionForm>
        </Collapsible>
      ) : !arms.length ? (
        <Panel><p className="px-5 py-10 text-center text-sm text-muted-foreground">You have no assigned classes yet.</p></Panel>
      ) : null}

      {notes.length === 0 ? (
        <Panel><p className="px-5 py-10 text-center text-sm text-muted-foreground">No lesson notes yet. Write your first weekly note above to keep your scheme of work on record.</p></Panel>
      ) : (
        <div className="space-y-4">
          {notes.map(({ n, subjectName, className, armName }) => (
            <Panel
              key={n.id}
              title={
                <span className="inline-flex flex-wrap items-center gap-2">
                  <NotebookPen className="h-4 w-4 text-[hsl(var(--brand))]" /> Week {n.week}: {n.title}
                </span>
              }
              description={`${subjectName} · ${className} ${armName} · updated ${formatDateTime(n.updatedAt)}`}
              actions={
                <>
                  <Pill tone={statusTone(n.status)}>{pretty(n.status)}</Pill>
                  {n.status === "draft" ? (
                    <InlineAction action={setLessonNoteStatusAction} fields={{ slug, id: n.id, status: "submitted" }} label="Submit for review" variant="brand" pendingText="Submitting…" />
                  ) : null}
                  {n.status === "submitted" && ctx.can("academics:manage") ? (
                    <InlineAction action={setLessonNoteStatusAction} fields={{ slug, id: n.id, status: "approved" }} label="Approve" variant="success" />
                  ) : null}
                  {n.status === "submitted" && canManage ? (
                    <InlineAction action={setLessonNoteStatusAction} fields={{ slug, id: n.id, status: "draft" }} label="Reopen" variant="ghost" />
                  ) : null}
                </>
              }
            >
              <div className="px-5 py-4">
                <details>
                  <summary className="cursor-pointer list-none text-xs font-bold text-[hsl(var(--brand))]">View lesson note</summary>
                  <p className="mt-2 whitespace-pre-line rounded-xl bg-muted/30 p-4 text-sm leading-relaxed">{n.content}</p>
                </details>
              </div>
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}
