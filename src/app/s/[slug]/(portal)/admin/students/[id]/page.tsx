import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq, sql } from "drizzle-orm";
import { ArrowLeft, IdCard, Phone, Plus, Printer } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { LEVELS, LEVEL_KEYS } from "@/lib/levels";
import { listArms } from "@/lib/school-queries";
import { archiveStudentAction, addGuardianAction, updateStudentAction } from "@/actions/admin";
import { PageHeader } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/fields";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Collapsible, EmptyRow, Panel, Pill, Table, TableWrap, Td, Th, Tr, statusTone, pretty } from "@/components/portal/ui";
import { InlineAction } from "@/components/portal/form-bits";
import { formatDate, formatMoney } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminStudentDetailPage({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  const ctx = await requirePortal(slug, "admin");
  const db = await getDb();
  const schoolId = ctx.school.id;

  const row = (
    await db
      .select({ st: s.students, armName: s.arms.name, className: s.classes.name })
      .from(s.students)
      .leftJoin(s.arms, eq(s.arms.id, s.students.armId))
      .leftJoin(s.classes, eq(s.classes.id, s.students.classId))
      .where(and(eq(s.students.id, id), eq(s.students.schoolId, schoolId)))
      .limit(1)
  )[0];
  if (!row) notFound();
  const st = row.st;

  const [guardians, invoices, payments, attendance, remarks, arms] = await Promise.all([
    db
      .select({ g: s.guardians, isPrimary: s.studentGuardians.isPrimary })
      .from(s.studentGuardians)
      .innerJoin(s.guardians, eq(s.guardians.id, s.studentGuardians.guardianId))
      .where(and(eq(s.studentGuardians.studentId, id), eq(s.guardians.schoolId, schoolId))),
    db
      .select({ inv: s.invoices, termName: s.terms.name })
      .from(s.invoices)
      .leftJoin(s.terms, eq(s.terms.id, s.invoices.termId))
      .where(and(eq(s.invoices.schoolId, schoolId), eq(s.invoices.studentId, id)))
      .orderBy(desc(s.invoices.createdAt)),
    db.select().from(s.payments).where(and(eq(s.payments.schoolId, schoolId), eq(s.payments.studentId, id))).orderBy(desc(s.payments.createdAt)).limit(10),
    db
      .select({ status: s.attendanceRecords.status, n: sql<number>`count(*)` })
      .from(s.attendanceRecords)
      .where(and(eq(s.attendanceRecords.schoolId, schoolId), eq(s.attendanceRecords.studentId, id)))
      .groupBy(s.attendanceRecords.status),
    db
      .select({ r: s.resultRemarks, termName: s.terms.name, sessionId: s.terms.sessionId })
      .from(s.resultRemarks)
      .leftJoin(s.terms, eq(s.terms.id, s.resultRemarks.termId))
      .where(and(eq(s.resultRemarks.schoolId, schoolId), eq(s.resultRemarks.studentId, id)))
      .orderBy(desc(s.resultRemarks.createdAt)),
    listArms(db, schoolId),
  ]);

  const attTotal = attendance.reduce((a, r) => a + Number(r.n), 0);
  const attPresent = Number(attendance.find((r) => r.status === "present")?.n ?? 0);
  const outstanding = invoices.filter((i) => i.inv.status === "unpaid" || i.inv.status === "partial").reduce((a, i) => a + (i.inv.total - i.inv.amountPaid), 0);
  const currency = ctx.school.currency || "NGN";
  const canManage = ctx.can("students:manage");

  return (
    <div className="space-y-6">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href={`/s/${slug}/admin/students`}>
            <ArrowLeft /> All students
          </Link>
        </Button>
      </div>
      <PageHeader
        title={`${st.lastName} ${st.firstName} ${st.middleName}`.trim()}
        description={`${st.admissionNumber} · ${row.armName ? `${row.className} ${row.armName}` : LEVELS[st.level as keyof typeof LEVELS]?.label ?? st.level} · ${st.gender}`}
        actions={
          <>
            <Pill tone={statusTone(st.status)}>{pretty(st.status)}</Pill>
            <Button asChild variant="outline" size="sm">
              <a href={`/api/students/${st.id}/id-card`} target="_blank" rel="noreferrer">
                <IdCard /> ID card
              </a>
            </Button>
            {ctx.can("results:read") ? (
              <Button asChild variant="outline" size="sm">
                <Link href={`/s/${slug}/admin/results?student=${st.id}`}>
                  <Printer /> Results
                </Link>
              </Button>
            ) : null}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title="Student profile" className="lg:col-span-2">
          <dl className="grid gap-x-6 gap-y-3 p-5 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-muted-foreground">Admission number</dt>
              <dd className="font-mono font-semibold">{st.admissionNumber}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Date of birth</dt>
              <dd className="font-medium">{formatDate(st.dateOfBirth)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Admitted</dt>
              <dd className="font-medium">{formatDate(st.admissionDate)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Level</dt>
              <dd className="font-medium">{LEVELS[st.level as keyof typeof LEVELS]?.label ?? st.level}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Stream</dt>
              <dd className="font-medium capitalize">{st.stream}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Class arm</dt>
              <dd className="font-medium">{row.armName ? `${row.className} ${row.armName}` : "Not assigned"}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-muted-foreground">Address</dt>
              <dd className="font-medium">{st.address || "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Blood group / genotype</dt>
              <dd className="font-medium">{[st.bloodGroup, st.genotype].filter(Boolean).join(" · ") || "—"}</dd>
            </div>
            <div className="sm:col-span-3">
              <dt className="text-xs text-muted-foreground">Allergies / medical notes</dt>
              <dd className="font-medium">{[st.allergies, st.medicalNotes].filter(Boolean).join(" — ") || "None recorded"}</dd>
            </div>
          </dl>
        </Panel>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border bg-card p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Attendance</p>
              <p className="mt-1 text-xl font-extrabold">{attTotal ? `${Math.round((attPresent / attTotal) * 100)}%` : "—"}</p>
              <p className="text-[11px] text-muted-foreground">{attPresent} of {attTotal} days present</p>
            </div>
            <div className="rounded-2xl border bg-card p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Outstanding fees</p>
              <p className="mt-1 text-xl font-extrabold">{formatMoney(outstanding, currency)}</p>
              <p className="text-[11px] text-muted-foreground">{invoices.length} invoice{invoices.length === 1 ? "" : "s"}</p>
            </div>
          </div>
          {canManage ? (
            <Panel>
              <div className="flex flex-wrap gap-2 p-4">
                <InlineAction
                  action={archiveStudentAction}
                  fields={{ slug, studentId: st.id }}
                  label="Archive student"
                  variant="outline"
                  pendingText="Archiving…"
                />
                <span className="text-xs text-muted-foreground">Archiving marks the student as withdrawn and hides them from active rosters.</span>
              </div>
            </Panel>
          ) : null}
        </div>
      </div>

      <Panel title={`Guardians (${guardians.length})`} description="Parents linked to this student. Parents with portal accounts can view results, fees and messages.">
        {guardians.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-muted-foreground">No guardian is linked yet.</p>
        ) : (
          <ul className="divide-y">
            {guardians.map(({ g, isPrimary }) => (
              <li key={g.id} className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-bold">
                    {g.firstName} {g.lastName} <span className="font-normal text-muted-foreground">· {g.relationship}</span>{" "}
                    {isPrimary ? <Pill tone="brand">Primary</Pill> : null}
                  </p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" /> {g.phone || "—"}</span>
                    <span>{g.email || "No email"}</span>
                    {g.userId ? <Pill tone="green">Portal account</Pill> : <Pill tone="slate">No portal login</Pill>}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
        {canManage ? (
          <div className="border-t p-5">
            <Collapsible summary={<span className="inline-flex items-center gap-2"><Plus className="h-4 w-4" /> Link another guardian</span>} tone="plain">
              <ActionForm action={addGuardianAction} resetOnSuccess>
                <input type="hidden" name="slug" value={slug} />
                <input type="hidden" name="studentId" value={st.id} />
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <Field label="First name" required><Input name="firstName" required /></Field>
                  <Field label="Last name" required><Input name="lastName" required /></Field>
                  <Field label="Relationship"><Select name="relationship" defaultValue="Parent"><option>Parent</option><option>Mother</option><option>Father</option><option>Guardian</option><option>Uncle</option><option>Aunt</option></Select></Field>
                  <Field label="Phone" required><Input name="phone" required placeholder="08031234567" /></Field>
                  <Field label="Email" hint="Existing or new email gets a parent portal account."><Input type="email" name="email" /></Field>
                  <Field label="Occupation"><Input name="occupation" /></Field>
                </div>
                <SubmitButton>Link guardian</SubmitButton>
              </ActionForm>
            </Collapsible>
          </div>
        ) : null}
      </Panel>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Fee invoices">
          <TableWrap>
            <Table>
              <thead>
                <tr><Th>Reference</Th><Th>Term</Th><Th>Total</Th><Th>Paid</Th><Th>Status</Th></tr>
              </thead>
              <tbody>
                {invoices.length === 0 ? (
                  <EmptyRow colSpan={5}>No invoices for this student yet.</EmptyRow>
                ) : (
                  invoices.map(({ inv, termName }) => (
                    <Tr key={inv.id}>
                      <Td className="font-mono text-xs">{inv.reference}</Td>
                      <Td>{termName ?? "—"}</Td>
                      <Td>{formatMoney(inv.total, currency)}</Td>
                      <Td>{formatMoney(inv.amountPaid, currency)}</Td>
                      <Td><Pill tone={statusTone(inv.status)}>{inv.status}</Pill></Td>
                    </Tr>
                  ))
                )}
              </tbody>
            </Table>
          </TableWrap>
        </Panel>

        <Panel title="Recent payments">
          <TableWrap>
            <Table>
              <thead>
                <tr><Th>Reference</Th><Th>Amount</Th><Th>Method</Th><Th>Status</Th><Th>Date</Th></tr>
              </thead>
              <tbody>
                {payments.length === 0 ? (
                  <EmptyRow colSpan={5}>No payments recorded.</EmptyRow>
                ) : (
                  payments.map((p) => (
                    <Tr key={p.id}>
                      <Td className="font-mono text-xs">{p.reference}</Td>
                      <Td className="font-semibold">{formatMoney(p.amount, currency)}</Td>
                      <Td className="capitalize">{pretty(p.method)}</Td>
                      <Td><Pill tone={statusTone(p.status)}>{p.status}</Pill></Td>
                      <Td className="text-xs text-muted-foreground">{formatDate(p.paidAt ?? p.createdAt)}</Td>
                    </Tr>
                  ))
                )}
              </tbody>
            </Table>
          </TableWrap>
        </Panel>
      </div>

      <Panel title="Result sheets">
        {remarks.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-muted-foreground">No result sheets exist for this student yet.</p>
        ) : (
          <ul className="divide-y">
            {remarks.map(({ r, termName }) => (
              <li key={r.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <div>
                  <p className="text-sm font-semibold">{termName ?? "Term"}</p>
                  <p className="text-xs text-muted-foreground">Teacher: {r.teacherComment || "—"}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Pill tone={statusTone(r.status)}>{pretty(r.status)}</Pill>
                  {r.status === "published" && ctx.can("results:read") ? (
                    <Button asChild variant="outline" size="sm">
                      <a href={`/api/reports/${st.id}/pdf?termId=${r.termId}`} target="_blank" rel="noreferrer">Report card</a>
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {canManage ? (
        <Collapsible summary="Edit student details">
          <ActionForm action={updateStudentAction}>
            <input type="hidden" name="slug" value={slug} />
            <input type="hidden" name="studentId" value={st.id} />
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="First name" required><Input name="firstName" defaultValue={st.firstName} required /></Field>
              <Field label="Middle name"><Input name="middleName" defaultValue={st.middleName} /></Field>
              <Field label="Last name" required><Input name="lastName" defaultValue={st.lastName} required /></Field>
              <Field label="Gender" required>
                <Select name="gender" defaultValue={st.gender}>
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                </Select>
              </Field>
              <Field label="Date of birth" required><Input type="date" name="dateOfBirth" defaultValue={st.dateOfBirth} required /></Field>
              <Field label="Level" required>
                <Select name="level" defaultValue={st.level}>
                  {LEVEL_KEYS.filter((l) => ctx.levels.includes(l) || l === st.level).map((l) => (
                    <option key={l} value={l}>{LEVELS[l].label}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Class arm">
                <Select name="armId" defaultValue={st.armId ?? ""}>
                  <option value="">Not assigned</option>
                  {arms.map((a) => (
                    <option key={a.id} value={a.id}>{a.label}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Stream">
                <Select name="stream" defaultValue={st.stream}>
                  <option value="general">General</option>
                  <option value="science">Science</option>
                  <option value="arts">Arts</option>
                  <option value="commercial">Commercial</option>
                </Select>
              </Field>
              <Field label="Status">
                <Select name="status" defaultValue={st.status}>
                  {["active", "suspended", "withdrawn", "graduated", "transferred"].map((x) => (
                    <option key={x} value={x}>{pretty(x)}</option>
                  ))}
                </Select>
              </Field>
            </div>
            <Field label="Address"><Input name="address" defaultValue={st.address} /></Field>
            <div className="grid gap-4 sm:grid-cols-4">
              <Field label="Blood group"><Input name="bloodGroup" defaultValue={st.bloodGroup} /></Field>
              <Field label="Genotype"><Input name="genotype" defaultValue={st.genotype} /></Field>
              <Field label="Allergies"><Input name="allergies" defaultValue={st.allergies} /></Field>
              <Field label="Medical notes"><Input name="medicalNotes" defaultValue={st.medicalNotes} /></Field>
            </div>
            <SubmitButton variant="brand">Save changes</SubmitButton>
          </ActionForm>
        </Collapsible>
      ) : null}
    </div>
  );
}
