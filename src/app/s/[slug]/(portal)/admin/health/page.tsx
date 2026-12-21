import { and, asc, desc, eq } from "drizzle-orm";
import { HeartPulse, Plus, ShieldAlert } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { addClinicVisitAction, addDisciplineAction } from "@/actions/operations";
import { PageHeader } from "@/components/ui/misc";
import { Field, Input, Select, Textarea } from "@/components/ui/fields";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Collapsible, EmptyRow, Panel, Pill, Table, TableWrap, Td, Th, Tr, statusTone } from "@/components/portal/ui";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminHealthPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, "admin");
  const db = await getDb();
  const schoolId = ctx.school.id;

  const [visits, incidents, students] = await Promise.all([
    db
      .select({ v: s.clinicVisits, firstName: s.students.firstName, lastName: s.students.lastName, admissionNumber: s.students.admissionNumber })
      .from(s.clinicVisits)
      .innerJoin(s.students, eq(s.students.id, s.clinicVisits.studentId))
      .where(eq(s.clinicVisits.schoolId, schoolId))
      .orderBy(desc(s.clinicVisits.visitDate), desc(s.clinicVisits.createdAt))
      .limit(200),
    db
      .select({ d: s.disciplineRecords, firstName: s.students.firstName, lastName: s.students.lastName, admissionNumber: s.students.admissionNumber })
      .from(s.disciplineRecords)
      .innerJoin(s.students, eq(s.students.id, s.disciplineRecords.studentId))
      .where(eq(s.disciplineRecords.schoolId, schoolId))
      .orderBy(desc(s.disciplineRecords.incidentDate), desc(s.disciplineRecords.createdAt))
      .limit(200),
    db.select({ id: s.students.id, firstName: s.students.firstName, lastName: s.students.lastName, admissionNumber: s.students.admissionNumber, bloodGroup: s.students.bloodGroup, genotype: s.students.genotype, allergies: s.students.allergies, medicalNotes: s.students.medicalNotes }).from(s.students).where(and(eq(s.students.schoolId, schoolId), eq(s.students.status, "active"))).orderBy(asc(s.students.lastName)).limit(1000),
  ]);

  const withAllergies = students.filter((st) => st.allergies || st.medicalNotes);
  const today = new Date().toISOString().slice(0, 10);
  const canHealth = ctx.can("health:manage");
  const canDiscipline = ctx.can("discipline:manage");

  return (
    <div className="space-y-6">
      <PageHeader title="Health & discipline" description={`${visits.length} clinic visit${visits.length === 1 ? "" : "s"} · ${incidents.length} discipline record${incidents.length === 1 ? "" : "s"} · ${withAllergies.length} student${withAllergies.length === 1 ? "" : "s"} with medical alerts`} />

      {canHealth ? (
        <Collapsible summary={<span className="inline-flex items-center gap-2"><HeartPulse className="h-4 w-4" /> Record a clinic visit</span>}>
          <ActionForm action={addClinicVisitAction} resetOnSuccess>
            <input type="hidden" name="slug" value={slug} />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Student" required className="sm:col-span-2">
                <Select name="studentId" required defaultValue="">
                  <option value="" disabled>Select…</option>
                  {students.map((st) => (
                    <option key={st.id} value={st.id}>{st.lastName} {st.firstName} ({st.admissionNumber})</option>
                  ))}
                </Select>
              </Field>
              <Field label="Visit date" required><Input type="date" name="visitDate" required defaultValue={today} /></Field>
              <Field label="Temperature (°C)"><Input name="temperature" placeholder="36.8" /></Field>
              <Field label="Complaint" required className="sm:col-span-2"><Input name="complaint" required placeholder="Headache and fever" /></Field>
              <Field label="Attended by"><Input name="attendedBy" placeholder="School nurse" /></Field>
              <Field label="Follow-up"><Input name="followUp" placeholder="Parent contacted" /></Field>
              <Field label="Diagnosis"><Textarea name="diagnosis" rows={2} /></Field>
              <Field label="Treatment given"><Textarea name="treatment" rows={2} /></Field>
            </div>
            <SubmitButton variant="brand">Save clinic visit</SubmitButton>
          </ActionForm>
        </Collapsible>
      ) : null}

      {canDiscipline ? (
        <Collapsible summary={<span className="inline-flex items-center gap-2"><ShieldAlert className="h-4 w-4" /> Record a discipline incident</span>}>
          <ActionForm action={addDisciplineAction} resetOnSuccess>
            <input type="hidden" name="slug" value={slug} />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Student" required className="sm:col-span-2">
                <Select name="studentId" required defaultValue="">
                  <option value="" disabled>Select…</option>
                  {students.map((st) => (
                    <option key={st.id} value={st.id}>{st.lastName} {st.firstName} ({st.admissionNumber})</option>
                  ))}
                </Select>
              </Field>
              <Field label="Incident date" required><Input type="date" name="incidentDate" required defaultValue={today} /></Field>
              <Field label="Severity" required>
                <Select name="severity" defaultValue="low">
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </Select>
              </Field>
              <Field label="Category"><Input name="category" placeholder="Punctuality / Conduct" /></Field>
              <Field label="Reported by"><Input name="reportedBy" placeholder={ctx.user?.name ?? ""} /></Field>
              <Field label="Description" required className="sm:col-span-2 lg:col-span-4"><Textarea name="description" rows={2} required /></Field>
              <Field label="Action taken" className="sm:col-span-2 lg:col-span-4"><Input name="actionTaken" placeholder="Parent informed; counselling session scheduled" /></Field>
            </div>
            <SubmitButton variant="brand">Save record</SubmitButton>
          </ActionForm>
        </Collapsible>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title={`Clinic visits (${visits.length})`}>
          <TableWrap>
            <Table>
              <thead><tr><Th>Date</Th><Th>Student</Th><Th>Complaint / diagnosis</Th><Th>Treatment</Th></tr></thead>
              <tbody>
                {visits.length === 0 ? (
                  <EmptyRow colSpan={4}>No clinic visits recorded.</EmptyRow>
                ) : (
                  visits.map(({ v, firstName, lastName, admissionNumber }) => (
                    <Tr key={v.id}>
                      <Td className="whitespace-nowrap text-xs">{formatDate(v.visitDate)}</Td>
                      <Td>
                        <p className="font-semibold">{lastName} {firstName}</p>
                        <p className="font-mono text-[11px] text-muted-foreground">{admissionNumber}</p>
                      </Td>
                      <Td>
                        <p className="font-medium">{v.complaint}</p>
                        {v.diagnosis ? <p className="text-xs text-muted-foreground">Dx: {v.diagnosis}</p> : null}
                        {v.temperature ? <p className="text-xs text-muted-foreground">Temp: {v.temperature}°C</p> : null}
                      </Td>
                      <Td className="text-xs">
                        <p>{v.treatment || "—"}</p>
                        {v.followUp ? <p className="text-muted-foreground">{v.followUp}</p> : null}
                      </Td>
                    </Tr>
                  ))
                )}
              </tbody>
            </Table>
          </TableWrap>
        </Panel>

        <Panel title={`Discipline records (${incidents.length})`}>
          <TableWrap>
            <Table>
              <thead><tr><Th>Date</Th><Th>Student</Th><Th>Incident</Th><Th>Action taken</Th><Th>Severity</Th></tr></thead>
              <tbody>
                {incidents.length === 0 ? (
                  <EmptyRow colSpan={5}>No discipline incidents recorded.</EmptyRow>
                ) : (
                  incidents.map(({ d, firstName, lastName, admissionNumber }) => (
                    <Tr key={d.id}>
                      <Td className="whitespace-nowrap text-xs">{formatDate(d.incidentDate)}</Td>
                      <Td>
                        <p className="font-semibold">{lastName} {firstName}</p>
                        <p className="font-mono text-[11px] text-muted-foreground">{admissionNumber}</p>
                      </Td>
                      <Td>
                        <p className="font-medium">{d.category}</p>
                        <p className="max-w-xs text-xs text-muted-foreground">{d.description}</p>
                      </Td>
                      <Td className="text-xs">{d.actionTaken || "—"}</Td>
                      <Td><Pill tone={statusTone(d.severity)}>{d.severity}</Pill></Td>
                    </Tr>
                  ))
                )}
              </tbody>
            </Table>
          </TableWrap>
        </Panel>
      </div>

      <Panel title="Medical alerts" description="Students with allergies or ongoing medical notes">
        <TableWrap>
          <Table>
            <thead><tr><Th>Student</Th><Th>Blood group</Th><Th>Genotype</Th><Th>Allergies</Th><Th>Medical notes</Th></tr></thead>
            <tbody>
              {withAllergies.length === 0 ? (
                <EmptyRow colSpan={5}>No medical alerts recorded for active students.</EmptyRow>
              ) : (
                withAllergies.map((st) => (
                  <Tr key={st.id}>
                    <Td className="font-semibold">{st.lastName} {st.firstName}</Td>
                    <Td>{st.bloodGroup || "—"}</Td>
                    <Td>{st.genotype || "—"}</Td>
                    <Td>{st.allergies || "—"}</Td>
                    <Td>{st.medicalNotes || "—"}</Td>
                  </Tr>
                ))
              )}
            </tbody>
          </Table>
        </TableWrap>
      </Panel>
    </div>
  );
}
