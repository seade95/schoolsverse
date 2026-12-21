import Link from "next/link";
import { and, asc, desc, eq, or, sql } from "drizzle-orm";
import { Plus, Search } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { LEVELS } from "@/lib/levels";
import { listArms } from "@/lib/school-queries";
import { createStudentAction } from "@/actions/admin";
import { PageHeader } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/fields";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Collapsible, EmptyRow, Panel, Pill, Table, TableWrap, Td, Th, Tr, statusTone } from "@/components/portal/ui";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminStudentsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ q?: string; level?: string; arm?: string; status?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await requirePortal(slug, "admin");
  const db = await getDb();
  const schoolId = ctx.school.id;
  const q = (sp.q ?? "").trim();
  const level = sp.level ?? "";
  const armId = sp.arm ?? "";
  const status = sp.status ?? "";

  const conds = [eq(s.students.schoolId, schoolId)];
  if (q) {
    const like = `%${q}%`;
    conds.push(or(sql`${s.students.firstName} || ' ' || ${s.students.lastName} like ${like}`, sql`${s.students.admissionNumber} like ${like}`, sql`${s.students.middleName} like ${like}`)!);
  }
  if (level) conds.push(eq(s.students.level, level));
  if (armId) conds.push(eq(s.students.armId, armId));
  if (status) conds.push(eq(s.students.status, status as "active"));

  const [rows, arms, counts] = await Promise.all([
    db
      .select({ st: s.students, armName: s.arms.name, className: s.classes.name })
      .from(s.students)
      .leftJoin(s.arms, eq(s.arms.id, s.students.armId))
      .leftJoin(s.classes, eq(s.classes.id, s.students.classId))
      .where(and(...conds))
      .orderBy(asc(s.students.lastName), asc(s.students.firstName))
      .limit(300),
    listArms(db, schoolId),
    db.select({ status: s.students.status, n: sql<number>`count(*)` }).from(s.students).where(eq(s.students.schoolId, schoolId)).groupBy(s.students.status),
  ]);

  const active = Number(counts.find((c) => c.status === "active")?.n ?? 0);
  const total = counts.reduce((a, c) => a + Number(c.n), 0);
  const canManage = ctx.can("students:manage");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Students"
        description={`${active} active of ${total} student records.`}
        actions={
          <Button asChild variant="outline" size="sm">
            <a href={`/api/export/students`} target="_blank" rel="noreferrer">Export CSV</a>
          </Button>
        }
      />

      <Panel>
        <form method="get" className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
          <Field label="Search" className="flex-1">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input name="q" defaultValue={q} placeholder="Name or admission number" className="pl-9" />
            </div>
          </Field>
          <Field label="Level">
            <Select name="level" defaultValue={level} className="sm:w-40">
              <option value="">All levels</option>
              {ctx.levels.map((l) => (
                <option key={l} value={l}>
                  {LEVELS[l].label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Class arm">
            <Select name="arm" defaultValue={armId} className="sm:w-44">
              <option value="">All classes</option>
              {arms.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Status">
            <Select name="status" defaultValue={status} className="sm:w-36">
              <option value="">Any status</option>
              {["active", "suspended", "withdrawn", "graduated", "transferred"].map((st) => (
                <option key={st} value={st}>
                  {st[0].toUpperCase() + st.slice(1)}
                </option>
              ))}
            </Select>
          </Field>
          <Button type="submit" variant="secondary">Filter</Button>
          {q || level || armId || status ? (
            <Button asChild variant="ghost">
              <Link href={`/s/${slug}/admin/students`}>Reset</Link>
            </Button>
          ) : null}
        </form>
      </Panel>

      {canManage ? (
        <Collapsible summary={<span className="inline-flex items-center gap-2"><Plus className="h-4 w-4" /> Enroll a new student</span>}>
          <ActionForm action={createStudentAction} resetOnSuccess>
            <input type="hidden" name="slug" value={slug} />
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="First name" required>
                <Input name="firstName" required placeholder="Chiamaka" />
              </Field>
              <Field label="Middle name">
                <Input name="middleName" placeholder="Grace" />
              </Field>
              <Field label="Last name" required>
                <Input name="lastName" required placeholder="Okafor" />
              </Field>
              <Field label="Gender" required>
                <Select name="gender" required defaultValue="">
                  <option value="" disabled>Select…</option>
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                </Select>
              </Field>
              <Field label="Date of birth" required>
                <Input type="date" name="dateOfBirth" required />
              </Field>
              <Field label="Level" required>
                <Select name="level" required defaultValue="">
                  <option value="" disabled>Select…</option>
                  {ctx.levels.map((l) => (
                    <option key={l} value={l}>
                      {LEVELS[l].label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Class arm" hint="Optional — arm sets the class automatically.">
                <Select name="armId" defaultValue="">
                  <option value="">No class arm yet</option>
                  {arms.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Stream (senior secondary)">
                <Select name="stream" defaultValue="general">
                  <option value="general">General</option>
                  <option value="science">Science</option>
                  <option value="arts">Arts</option>
                  <option value="commercial">Commercial</option>
                </Select>
              </Field>
              <Field label="Admission date" hint="Defaults to today.">
                <Input type="date" name="admissionDate" />
              </Field>
            </div>
            <Field label="Home address">
              <Input name="address" placeholder="12 Adeola Odeku Street, Victoria Island, Lagos" />
            </Field>
            <div className="grid gap-4 sm:grid-cols-4">
              <Field label="Blood group">
                <Input name="bloodGroup" placeholder="O+" />
              </Field>
              <Field label="Genotype">
                <Input name="genotype" placeholder="AA" />
              </Field>
              <Field label="Allergies">
                <Input name="allergies" placeholder="None" />
              </Field>
              <Field label="Medical notes">
                <Input name="medicalNotes" placeholder="Asthma inhaler" />
              </Field>
            </div>
            <div className="rounded-2xl border bg-muted/30 p-4">
              <p className="mb-3 text-sm font-bold">Primary parent / guardian</p>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="Guardian first name">
                  <Input name="guardianFirstName" placeholder="Ifeoma" />
                </Field>
                <Field label="Guardian last name">
                  <Input name="guardianLastName" placeholder="Okafor" />
                </Field>
                <Field label="Relationship">
                  <Select name="guardianRelationship" defaultValue="Mother">
                    <option>Mother</option>
                    <option>Father</option>
                    <option>Parent</option>
                    <option>Guardian</option>
                  </Select>
                </Field>
                <Field label="Guardian phone">
                  <Input name="guardianPhone" placeholder="08031234567" />
                </Field>
                <Field label="Guardian email" hint="Creates a parent portal account if new.">
                  <Input type="email" name="guardianEmail" placeholder="ifeoma@example.com" />
                </Field>
              </div>
            </div>
            <SubmitButton variant="brand">Enroll student</SubmitButton>
          </ActionForm>
        </Collapsible>
      ) : null}

      <Panel title={`Student register (${rows.length})`}>
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th>Admission no.</Th>
                <Th>Student</Th>
                <Th>Level</Th>
                <Th>Class arm</Th>
                <Th>Status</Th>
                <Th>Admitted</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <EmptyRow colSpan={7}>No students match your filter.</EmptyRow>
              ) : (
                rows.map(({ st, armName, className }) => (
                  <Tr key={st.id}>
                    <Td className="font-mono text-xs">{st.admissionNumber}</Td>
                    <Td>
                      <Link href={`/s/${slug}/admin/students/${st.id}`} className="font-semibold text-[hsl(var(--brand))] hover:underline">
                        {st.lastName} {st.firstName}
                      </Link>
                      <p className="text-xs text-muted-foreground">{st.gender === "female" ? "Female" : "Male"} · {formatDate(st.dateOfBirth)}</p>
                    </Td>
                    <Td className="uppercase">{st.level}</Td>
                    <Td>{armName ? `${className} ${armName}` : "—"}</Td>
                    <Td>
                      <Pill tone={statusTone(st.status)}>{st.status}</Pill>
                    </Td>
                    <Td className="text-xs text-muted-foreground">{formatDate(st.admissionDate)}</Td>
                    <Td className="text-right">
                      <Button asChild variant="ghost" size="sm">
                        <Link href={`/s/${slug}/admin/students/${st.id}`}>Open</Link>
                      </Button>
                    </Td>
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
