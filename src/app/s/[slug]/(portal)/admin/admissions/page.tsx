import Link from "next/link";
import { and, desc, eq, inArray } from "drizzle-orm";
import { ClipboardCheck, GraduationCap, Mail, Phone } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { LEVELS, type LevelKey } from "@/lib/levels";
import { listArms } from "@/lib/school-queries";
import { decideApplicationAction, enrollApplicationAction } from "@/actions/admin";
import { PageHeader } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/fields";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Collapsible, EmptyRow, Panel, Pill, Table, TableWrap, Td, Th, Tr, statusTone, pretty } from "@/components/portal/ui";
import { formatDate } from "@/lib/utils";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const STATUSES = ["submitted", "screening", "interview_scheduled", "accepted", "waitlisted", "rejected", "enrolled"] as const;
const DECISIONS = ["screening", "interview_scheduled", "accepted", "waitlisted", "rejected"] as const;

export default async function AdminAdmissionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await requirePortal(slug, "admin");
  const db = await getDb();
  const schoolId = ctx.school.id;
  const filter = STATUSES.includes((sp.status ?? "") as (typeof STATUSES)[number]) ? (sp.status as string) : "";

  const where = filter ? and(eq(s.applications.schoolId, schoolId), eq(s.applications.status, filter as "submitted")) : eq(s.applications.schoolId, schoolId);
  const [apps, arms, counts] = await Promise.all([
    db.select().from(s.applications).where(where).orderBy(desc(s.applications.createdAt)).limit(200),
    listArms(db, schoolId, ),
    db.select({ status: s.applications.status, n: s.applications.id }).from(s.applications).where(eq(s.applications.schoolId, schoolId)),
  ]);
  const countBy = new Map<string, number>();
  for (const c of counts) countBy.set(c.status, (countBy.get(c.status) ?? 0) + 1);

  const events = apps.length
    ? await db.select().from(s.applicationEvents).where(and(eq(s.applicationEvents.schoolId, schoolId), inArray(s.applicationEvents.applicationId, apps.map((a) => a.id)))).orderBy(desc(s.applicationEvents.createdAt))
    : [];
  const eventsBy = new Map<string, typeof events>();
  for (const e of events) {
    const list = eventsBy.get(e.applicationId) ?? [];
    list.push(e);
    eventsBy.set(e.applicationId, list);
  }

  const canManage = ctx.can("admissions:manage");

  return (
    <div className="space-y-6">
      <PageHeader title="Admissions" description="Review applications, schedule assessments and enroll accepted students in one click." />

      <div className="flex flex-wrap gap-2">
        <Link href={`/s/${slug}/admin/admissions`} className={cn("rounded-full border px-3 py-1.5 text-xs font-semibold", !filter ? "bg-[rgb(var(--brand))] text-[rgb(var(--brand-foreground))]" : "hover:bg-lightgreen-50")}>
          All ({counts.length})
        </Link>
        {STATUSES.map((st) => (
          <Link key={st} href={`/s/${slug}/admin/admissions?status=${st}`} className={cn("rounded-full border px-3 py-1.5 text-xs font-semibold", filter === st ? "bg-[rgb(var(--brand))] text-[rgb(var(--brand-foreground))]" : "hover:bg-lightgreen-50")}>
            {pretty(st)} ({countBy.get(st) ?? 0})
          </Link>
        ))}
      </div>

      <div className="space-y-4">
        {apps.length === 0 ? (
          <Panel>
            <p className="px-5 py-10 text-center text-sm text-muted-foreground">No applications {filter ? `with status “${pretty(filter)}”` : "yet"}. Applications submitted on your public admissions page appear here.</p>
          </Panel>
        ) : (
          apps.map((app) => (
            <Panel key={app.id} className="overflow-visible">
              <div className="flex flex-col gap-4 p-5 lg:flex-row lg:items-start lg:justify-between">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-extrabold">
                      {app.firstName} {app.otherNames} {app.lastName}
                    </h2>
                    <Pill tone={statusTone(app.status)}>{pretty(app.status)}</Pill>
                    <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-bold uppercase">{LEVELS[app.level as LevelKey]?.label ?? app.level}</span>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span className="font-mono font-semibold text-foreground">{app.reference}</span>
                    <span>Applied {formatDate(app.createdAt)}</span>
                    <span>{app.gender === "female" ? "Female" : "Male"} · DOB {formatDate(app.dateOfBirth)}</span>
                    {app.entranceScore !== null ? <span>Entrance score: <strong className="text-foreground">{app.entranceScore}%</strong></span> : null}
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                    <span className="inline-flex items-center gap-1"><Mail className="h-3.5 w-3.5 text-muted-foreground" /> {app.parentName} · {app.parentEmail}</span>
                    <span className="inline-flex items-center gap-1"><Phone className="h-3.5 w-3.5 text-muted-foreground" /> {app.parentPhone}</span>
                  </div>
                  {(app.previousSchool || app.medicalNotes || app.address) ? (
                    <div className="grid gap-1 rounded-xl border bg-milk p-3 text-xs">
                      {app.previousSchool ? <p><span className="text-muted-foreground">Previous school:</span> {app.previousSchool}</p> : null}
                      {app.address ? <p><span className="text-muted-foreground">Address:</span> {app.address}</p> : null}
                      {app.medicalNotes ? <p><span className="text-muted-foreground">Medical notes:</span> {app.medicalNotes}</p> : null}
                    </div>
                  ) : null}
                  {app.decisionNotes ? <p className="rounded-xl border border-[rgb(var(--brand) / 0.2)] bg-[rgb(var(--brand) / 0.05)] px-3 py-2 text-xs"><strong>Admissions note:</strong> {app.decisionNotes}</p> : null}
                  {(eventsBy.get(app.id) ?? []).length ? (
                    <ul className="space-y-1 text-[11px] text-muted-foreground">
                      {(eventsBy.get(app.id) ?? []).slice(0, 4).map((e) => (
                        <li key={e.id}>
                          <span className="font-semibold text-foreground">{pretty(e.status)}</span> · {e.note} · {formatDate(e.createdAt)}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>

                {canManage && app.status !== "enrolled" ? (
                  <div className="w-full shrink-0 space-y-3 lg:w-96">
                    <Collapsible summary={<span className="inline-flex items-center gap-2"><ClipboardCheck className="h-4 w-4" /> Decide / update status</span>} open={app.status === "submitted"}>
                      <ActionForm action={decideApplicationAction}>
                        <input type="hidden" name="slug" value={slug} />
                        <input type="hidden" name="applicationId" value={app.id} />
                        <Field label="Decision / status" required>
                          <Select name="status" defaultValue={DECISIONS.includes(app.status as (typeof DECISIONS)[number]) ? app.status : "screening"} required>
                            {DECISIONS.map((d) => (
                              <option key={d} value={d}>{pretty(d)}</option>
                            ))}
                          </Select>
                        </Field>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <Field label="Assessment date"><Input type="date" name="examDate" defaultValue={app.examDate ?? ""} /></Field>
                          <Field label="Interview date"><Input type="date" name="interviewDate" defaultValue={app.interviewDate ?? ""} /></Field>
                        </div>
                        <Field label="Entrance score (%)"><Input type="number" name="entranceScore" min={0} max={100} defaultValue={app.entranceScore ?? ""} /></Field>
                        <Field label="Note to parent"><Textarea name="note" rows={2} defaultValue={app.decisionNotes} placeholder="e.g. Bring original documents to the interview." /></Field>
                        <SubmitButton size="sm" variant="brand">Save decision & notify parent</SubmitButton>
                      </ActionForm>
                    </Collapsible>
                    {app.status === "accepted" ? (
                      <Collapsible summary={<span className="inline-flex items-center gap-2"><GraduationCap className="h-4 w-4" /> Enroll as student</span>} open tone="plain">
                        <ActionForm action={enrollApplicationAction}>
                          <input type="hidden" name="slug" value={slug} />
                          <input type="hidden" name="applicationId" value={app.id} />
                          <Field label="Assign class arm" hint="Optional — you can assign the class later.">
                            <Select name="armId" defaultValue="">
                              <option value="">No class arm yet</option>
                              {arms.filter((a) => a.level === app.level).map((a) => (
                                <option key={a.id} value={a.id}>{a.label}</option>
                              ))}
                            </Select>
                          </Field>
                          <SubmitButton size="sm" variant="success">Enroll student & create parent account</SubmitButton>
                        </ActionForm>
                      </Collapsible>
                    ) : null}
                  </div>
                ) : app.status === "enrolled" && app.convertedStudentId ? (
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/s/${slug}/admin/students/${app.convertedStudentId}`}>Open student record</Link>
                  </Button>
                ) : null}
              </div>
            </Panel>
          ))
        )}
      </div>
    </div>
  );
}
