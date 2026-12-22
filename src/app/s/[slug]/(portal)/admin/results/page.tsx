import Link from "next/link";
import { and, asc, desc, eq } from "drizzle-orm";
import { Award, KeyRound, Printer, Send } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { listArms, listTerms } from "@/lib/school-queries";
import { generatePinsAction, resultWorkflowAction, saveRemarkAction } from "@/actions/results";
import { PageHeader } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/fields";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Collapsible, EmptyRow, Panel, Pill, Table, TableWrap, Td, Th, Tr, statusTone, pretty } from "@/components/portal/ui";
import { InlineAction } from "@/components/portal/form-bits";
import { cn, formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

const WORKFLOW: { action: "submit" | "approve" | "publish" | "withhold" | "unpublish"; label: string; variant: "outline" | "brand" | "destructive" | "ghost" }[] = [
  { action: "submit", label: "Submit", variant: "outline" },
  { action: "approve", label: "Approve", variant: "outline" },
  { action: "publish", label: "Publish", variant: "brand" },
  { action: "withhold", label: "Withhold", variant: "destructive" },
  { action: "unpublish", label: "Unpublish", variant: "ghost" },
];

export default async function AdminResultsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ term?: string; arm?: string; student?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await requirePortal(slug, "admin");
  const db = await getDb();
  const schoolId = ctx.school.id;

  const [terms, arms] = await Promise.all([listTerms(db, schoolId), listArms(db, schoolId)]);
  const term = terms.find((t) => t.id === sp.term) ?? terms.find((t) => t.isCurrent) ?? terms[0] ?? null;
  const armFilter = arms.find((a) => a.id === sp.arm) ?? null;

  const [sheets, pins] = term
    ? await Promise.all([
        db
          .select({
            r: s.resultRemarks,
            admissionNumber: s.students.admissionNumber,
            firstName: s.students.firstName,
            lastName: s.students.lastName,
            armName: s.arms.name,
            className: s.classes.name,
          })
          .from(s.resultRemarks)
          .innerJoin(s.students, eq(s.students.id, s.resultRemarks.studentId))
          .leftJoin(s.arms, eq(s.arms.id, s.resultRemarks.armId))
          .leftJoin(s.classes, eq(s.classes.id, s.arms.classId))
          .where(and(eq(s.resultRemarks.schoolId, schoolId), eq(s.resultRemarks.termId, term.id)))
          .orderBy(asc(s.classes.sortOrder), asc(s.classes.name), asc(s.arms.name), asc(s.students.lastName))
          .limit(1000),
        db
          .select({ pin: s.reportCardPins, studentFirst: s.students.firstName, studentLast: s.students.lastName })
          .from(s.reportCardPins)
          .leftJoin(s.students, eq(s.students.id, s.reportCardPins.usedByStudentId))
          .where(and(eq(s.reportCardPins.schoolId, schoolId), eq(s.reportCardPins.termId, term.id)))
          .orderBy(desc(s.reportCardPins.createdAt))
          .limit(100),
      ])
    : [[], []];

  const visible = armFilter ? sheets.filter((x) => x.r.armId === armFilter.id) : sheets;
  const armsWithSheets = arms.filter((a) => sheets.some((x) => x.r.armId === a.id));
  const canPublish = ctx.can("results:publish");
  const canApprove = ctx.can("results:approve");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Results & report cards"
        description="Review score sheets, move them through the approval workflow and publish report cards to students and parents."
        actions={
          terms.length ? (
            <form method="get" className="flex items-end gap-2">
              {armFilter ? <input type="hidden" name="arm" value={armFilter.id} /> : null}
              <Select name="term" defaultValue={term?.id ?? ""} className="h-9 w-64 text-xs">
                {terms.map((t) => (
                  <option key={t.id} value={t.id}>{t.label}{t.isCurrent ? " (current)" : ""}</option>
                ))}
              </Select>
              <Button type="submit" variant="outline" size="sm">View</Button>
            </form>
          ) : null
        }
      />

      {!term ? (
        <Panel><p className="px-5 py-10 text-center text-sm text-muted-foreground">Create an academic session and term in School settings to start recording results.</p></Panel>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <Link href={`/s/${slug}/admin/results?term=${term.id}`} className={cn("rounded-full border px-3 py-1.5 text-xs font-semibold", !armFilter ? "bg-[rgb(var(--brand))] text-[rgb(var(--brand-foreground))]" : "hover:bg-lightgreen-50")}>
              All arms ({sheets.length})
            </Link>
            {armsWithSheets.map((a) => (
              <Link key={a.id} href={`/s/${slug}/admin/results?term=${term.id}&arm=${a.id}`} className={cn("rounded-full border px-3 py-1.5 text-xs font-semibold", armFilter?.id === a.id ? "bg-[rgb(var(--brand))] text-[rgb(var(--brand-foreground))]" : "hover:bg-lightgreen-50")}>
                {a.label} ({sheets.filter((x) => x.r.armId === a.id).length})
              </Link>
            ))}
          </div>

          <Panel title="Workflow by class arm" description="Submit → Approve → Publish. Withholding hides a published result; unpublishing returns it to draft.">
            <TableWrap>
              <Table>
                <thead>
                  <tr><Th>Class arm</Th><Th>Draft</Th><Th>Submitted</Th><Th>Approved</Th><Th>Published</Th><Th>Withheld</Th><Th>Actions</Th></tr>
                </thead>
                <tbody>
                  {armsWithSheets.length === 0 ? (
                    <EmptyRow colSpan={7}>No result sheets for {term.label} yet. Teachers create sheets by entering scores.</EmptyRow>
                  ) : (
                    armsWithSheets.map((a) => {
                      const rows = sheets.filter((x) => x.r.armId === a.id);
                      const count = (st: string) => rows.filter((x) => x.r.status === st).length;
                      return (
                        <Tr key={a.id}>
                          <Td className="font-semibold">{a.label}</Td>
                          <Td>{count("draft")}</Td>
                          <Td>{count("submitted")}</Td>
                          <Td>{count("approved")}</Td>
                          <Td>{count("published")}</Td>
                          <Td>{count("withheld")}</Td>
                          <Td>
                            <div className="flex flex-wrap gap-1.5">
                              {WORKFLOW.map((w) => {
                                if ((w.action === "approve" || w.action === "publish") && !canApprove) return null;
                                if (w.action === "withhold" && !canPublish) return null;
                                return (
                                  <InlineAction
                                    key={w.action}
                                    action={resultWorkflowAction}
                                    fields={{ slug, termId: term.id, armId: a.id, action: w.action }}
                                    label={w.label}
                                    variant={w.variant}
                                    pendingText="…"
                                  />
                                );
                              })}
                            </div>
                          </Td>
                        </Tr>
                      );
                    })
                  )}
                </tbody>
              </Table>
            </TableWrap>
          </Panel>

          <Panel title={`Result sheets (${visible.length})`} description={`${term.label} · edit comments and attendance; open a printable report card`}>
            <TableWrap>
              <Table>
                <thead>
                  <tr><Th>Student</Th><Th>Class arm</Th><Th>Status</Th><Th>Comments</Th><Th>Report card</Th></tr>
                </thead>
                <tbody>
                  {visible.length === 0 ? (
                    <EmptyRow colSpan={5}>No result sheets to show for this selection.</EmptyRow>
                  ) : (
                    visible.map(({ r, admissionNumber, firstName, lastName, armName, className }) => (
                      <Tr key={r.id}>
                        <Td>
                          <p className="font-semibold">{lastName} {firstName}</p>
                          <p className="font-mono text-[11px] text-muted-foreground">{admissionNumber}</p>
                        </Td>
                        <Td>{armName ? `${className} ${armName}` : "—"}</Td>
                        <Td>
                          <Pill tone={statusTone(r.status)}>{pretty(r.status)}</Pill>
                          {r.publishedAt ? <p className="mt-1 text-[10px] text-muted-foreground">{formatDateTime(r.publishedAt)}</p> : null}
                        </Td>
                        <Td className="max-w-[320px]">
                          <details className="group">
                            <summary className="cursor-pointer list-none text-xs font-semibold text-[rgb(var(--brand))]">
                              {r.teacherComment || r.principalComment ? "View / edit" : "Add comments"}
                            </summary>
                            <div className="pt-3">
                              <ActionForm action={saveRemarkAction}>
                                <input type="hidden" name="slug" value={slug} />
                                <input type="hidden" name="termId" value={term.id} />
                                <input type="hidden" name="studentId" value={r.studentId} />
                                <Field label="Teacher's comment">
                                  <Textarea name="teacherComment" rows={2} defaultValue={r.teacherComment} />
                                </Field>
                                {canApprove ? (
                                  <Field label="Principal's comment">
                                    <Textarea name="principalComment" rows={2} defaultValue={r.principalComment} />
                                  </Field>
                                ) : null}
                                <div className="grid grid-cols-2 gap-2">
                                  <Field label="Days present"><Input type="number" name="attendancePresent" min={0} defaultValue={r.attendancePresent} /></Field>
                                  <Field label="Days school opened"><Input type="number" name="attendanceTotal" min={0} defaultValue={r.attendanceTotal} /></Field>
                                </div>
                                <SubmitButton size="sm">Save comments</SubmitButton>
                              </ActionForm>
                            </div>
                          </details>
                        </Td>
                        <Td>
                          <Button asChild variant="outline" size="sm">
                            <a href={`/api/reports/${r.studentId}/pdf?termId=${term.id}`} target="_blank" rel="noreferrer">
                              <Printer /> {r.status === "published" ? "Report card" : "Preview"}
                            </a>
                          </Button>
                        </Td>
                      </Tr>
                    ))
                  )}
                </tbody>
              </Table>
            </TableWrap>
          </Panel>

          <div className="grid gap-6 xl:grid-cols-3">
            <Panel title="Result checker pins" description="Scratch cards for the public result-check page">
              <div className="space-y-4 p-5">
                <ActionForm action={generatePinsAction} resetOnSuccess>
                  <input type="hidden" name="slug" value={slug} />
                  <input type="hidden" name="termId" value={term.id} />
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Number of cards"><Input type="number" name="count" min={1} max={500} defaultValue={20} /></Field>
                    <div className="flex items-end"><SubmitButton variant="brand" className="w-full"><KeyRound /> Generate pins</SubmitButton></div>
                  </div>
                </ActionForm>
                <p className="text-xs text-muted-foreground">Cards are bound to one student on first use. {pins.filter((p) => p.pin.status === "unused").length} unused of {pins.length} shown.</p>
              </div>
            </Panel>
            <Panel title="Generated cards" className="xl:col-span-2">
              <TableWrap>
                <Table>
                  <thead><tr><Th>Serial</Th><Th>PIN</Th><Th>Status</Th><Th>Bound to</Th><Th>Used</Th></tr></thead>
                  <tbody>
                    {pins.length === 0 ? (
                      <EmptyRow colSpan={5}>No result checker cards have been generated for this term yet.</EmptyRow>
                    ) : (
                      pins.map(({ pin, studentFirst, studentLast }) => (
                        <Tr key={pin.id}>
                          <Td className="font-mono text-xs font-semibold">{pin.serial}</Td>
                          <Td className="font-mono text-xs">{pin.pin}</Td>
                          <Td><Pill tone={statusTone(pin.status)}>{pin.status}</Pill></Td>
                          <Td>{studentFirst ? `${studentLast} ${studentFirst}` : "—"}</Td>
                          <Td className="text-xs text-muted-foreground">{pin.usedAt ? formatDateTime(pin.usedAt) : "—"}</Td>
                        </Tr>
                      ))
                    )}
                  </tbody>
                </Table>
              </TableWrap>
            </Panel>
          </div>

          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Award className="h-4 w-4" />
            <span>Nursery & primary use A–F grading; JSS and SSS use the WAEC 9-point scale (A1–F9). Early years use developmental ratings.</span>
          </div>
        </>
      )}
    </div>
  );
}
