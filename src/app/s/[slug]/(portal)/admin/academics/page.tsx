import { and, asc, eq, sql } from "drizzle-orm";
import { BookOpen, Layers, Plus, Users } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { LEVELS, LEVEL_KEYS } from "@/lib/levels";
import { activeTerm } from "@/lib/school-queries";
import { assignSubjectAction, createArmAction, createClassAction, createSubjectAction, removeClassSubjectAction } from "@/actions/admin";
import { PageHeader } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select } from "@/components/ui/fields";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Collapsible, EmptyRow, Panel, Pill, Table, TableWrap, Td, Th, Tr } from "@/components/portal/ui";
import { InlineAction } from "@/components/portal/form-bits";

export const dynamic = "force-dynamic";

export default async function AdminAcademicsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, "admin");
  const db = await getDb();
  const schoolId = ctx.school.id;

  const [classes, armRows, subjects, staffRows, assignments, term] = await Promise.all([
    db.select().from(s.classes).where(eq(s.classes.schoolId, schoolId)).orderBy(asc(s.classes.sortOrder), asc(s.classes.name)),
    db
      .select({ arm: s.arms, className: s.classes.name, level: s.classes.level, formTeacher: sql<string>`coalesce(${s.staff.firstName} || ' ' || ${s.staff.lastName}, '')`, students: sql<number>`(select count(*) from students st where st.arm_id = ${s.arms.id} and st.status = 'active')` })
      .from(s.arms)
      .innerJoin(s.classes, eq(s.classes.id, s.arms.classId))
      .leftJoin(s.staff, eq(s.staff.id, s.arms.formTeacherId))
      .where(eq(s.arms.schoolId, schoolId))
      .orderBy(asc(s.classes.sortOrder), asc(s.classes.name), asc(s.arms.name)),
    db.select().from(s.subjects).where(eq(s.subjects.schoolId, schoolId)).orderBy(asc(s.subjects.level), asc(s.subjects.name)),
    db.select().from(s.staff).where(and(eq(s.staff.schoolId, schoolId), eq(s.staff.status, "active"))).orderBy(asc(s.staff.lastName)),
    db
      .select({ cs: s.classSubjects, armName: s.arms.name, className: s.classes.name, subjectName: s.subjects.name, subjectCode: s.subjects.code, teacherFirst: s.staff.firstName, teacherLast: s.staff.lastName })
      .from(s.classSubjects)
      .innerJoin(s.arms, eq(s.arms.id, s.classSubjects.armId))
      .innerJoin(s.classes, eq(s.classes.id, s.arms.classId))
      .innerJoin(s.subjects, eq(s.subjects.id, s.classSubjects.subjectId))
      .leftJoin(s.staff, eq(s.staff.id, s.classSubjects.teacherId))
      .where(eq(s.classSubjects.schoolId, schoolId))
      .orderBy(asc(s.classes.sortOrder), asc(s.classes.name), asc(s.arms.name), asc(s.subjects.name)),
    activeTerm(db, schoolId),
  ]);

  const canManage = ctx.can("academics:manage");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Classes & subjects"
        description={`${classes.length} classes · ${armRows.length} class arms · ${subjects.length} subjects${term ? ` · Current term: ${term.label}` : ""}`}
      />

      {canManage ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Collapsible summary={<span className="inline-flex items-center gap-2"><Plus className="h-4 w-4" /> Create a class</span>}>
            <ActionForm action={createClassAction} resetOnSuccess>
              <input type="hidden" name="slug" value={slug} />
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Class name" required><Input name="name" required placeholder="JSS 1" /></Field>
                <Field label="Level" required>
                  <Select name="level" required defaultValue="">
                    <option value="" disabled>Select…</option>
                    {ctx.levels.map((l) => (
                      <option key={l} value={l}>{LEVELS[l].label}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Sort order"><Input type="number" name="sortOrder" defaultValue={classes.length + 1} min={0} /></Field>
              </div>
              <SubmitButton variant="brand">Create class</SubmitButton>
            </ActionForm>
          </Collapsible>

          <Collapsible summary={<span className="inline-flex items-center gap-2"><Layers className="h-4 w-4" /> Add a class arm</span>}>
            <ActionForm action={createArmAction} resetOnSuccess>
              <input type="hidden" name="slug" value={slug} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Class" required>
                  <Select name="classId" required defaultValue="">
                    <option value="" disabled>Select…</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>{c.name} ({LEVELS[c.level as keyof typeof LEVELS]?.shortLabel ?? c.level})</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Arm name" required><Input name="name" required placeholder="A" /></Field>
                <Field label="Capacity"><Input type="number" name="capacity" defaultValue={40} min={1} /></Field>
                <Field label="Form teacher">
                  <Select name="formTeacherId" defaultValue="">
                    <option value="">Not assigned</option>
                    {staffRows.map((st) => (
                      <option key={st.id} value={st.id}>{st.lastName} {st.firstName} — {st.jobTitle}</option>
                    ))}
                  </Select>
                </Field>
              </div>
              <SubmitButton variant="brand">Add arm</SubmitButton>
            </ActionForm>
          </Collapsible>

          <Collapsible summary={<span className="inline-flex items-center gap-2"><BookOpen className="h-4 w-4" /> Create a subject</span>}>
            <ActionForm action={createSubjectAction} resetOnSuccess>
              <input type="hidden" name="slug" value={slug} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Subject name" required><Input name="name" required placeholder="Further Mathematics" /></Field>
                <Field label="Subject code" required><Input name="code" required placeholder="FMT" maxLength={12} /></Field>
                <Field label="Level" required>
                  <Select name="level" required defaultValue="">
                    <option value="" disabled>Select…</option>
                    {ctx.levels.map((l) => (
                      <option key={l} value={l}>{LEVELS[l].label}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Stream">
                  <Select name="stream" defaultValue="general">
                    <option value="general">General</option>
                    <option value="science">Science</option>
                    <option value="arts">Arts</option>
                    <option value="commercial">Commercial</option>
                  </Select>
                </Field>
              </div>
              <label className="flex items-center gap-2 text-sm"><Checkbox name="isCore" defaultChecked /> Core subject</label>
              <SubmitButton variant="brand">Create subject</SubmitButton>
            </ActionForm>
          </Collapsible>

          <Collapsible summary={<span className="inline-flex items-center gap-2"><Users className="h-4 w-4" /> Assign subject to an arm & teacher</span>}>
            <ActionForm action={assignSubjectAction} resetOnSuccess>
              <input type="hidden" name="slug" value={slug} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Class arm" required>
                  <Select name="armId" required defaultValue="">
                    <option value="" disabled>Select…</option>
                    {armRows.map(({ arm, className }) => (
                      <option key={arm.id} value={arm.id}>{className} {arm.name}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Subject" required>
                  <Select name="subjectId" required defaultValue="">
                    <option value="" disabled>Select…</option>
                    {subjects.map((sub) => (
                      <option key={sub.id} value={sub.id}>{sub.name} ({sub.level.toUpperCase()})</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Subject teacher">
                  <Select name="teacherId" defaultValue="">
                    <option value="">Not assigned</option>
                    {staffRows.map((st) => (
                      <option key={st.id} value={st.id}>{st.lastName} {st.firstName} — {st.jobTitle}</option>
                    ))}
                  </Select>
                </Field>
              </div>
              <SubmitButton variant="brand">Assign subject</SubmitButton>
            </ActionForm>
          </Collapsible>
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title={`Classes (${classes.length})`}>
          <TableWrap>
            <Table>
              <thead><tr><Th>Class</Th><Th>Level</Th><Th>Arms</Th></tr></thead>
              <tbody>
                {classes.length === 0 ? (
                  <EmptyRow colSpan={3}>No classes yet. Create your first class above (or use the onboarding wizard).</EmptyRow>
                ) : (
                  classes.map((c) => (
                    <Tr key={c.id}>
                      <Td className="font-semibold">{c.name}</Td>
                      <Td>{LEVELS[c.level as keyof typeof LEVELS]?.label ?? c.level}</Td>
                      <Td>{armRows.filter((a) => a.arm.classId === c.id).map((a) => a.arm.name).join(", ") || "—"}</Td>
                    </Tr>
                  ))
                )}
              </tbody>
            </Table>
          </TableWrap>
        </Panel>

        <Panel title={`Class arms (${armRows.length})`}>
          <TableWrap>
            <Table>
              <thead><tr><Th>Arm</Th><Th>Level</Th><Th>Form teacher</Th><Th>Students</Th><Th>Capacity</Th></tr></thead>
              <tbody>
                {armRows.length === 0 ? (
                  <EmptyRow colSpan={5}>No class arms yet.</EmptyRow>
                ) : (
                  armRows.map(({ arm, className, level, formTeacher, students }) => (
                    <Tr key={arm.id}>
                      <Td className="font-semibold">{className} {arm.name}</Td>
                      <Td className="uppercase">{level}</Td>
                      <Td>{formTeacher || <span className="text-muted-foreground">Unassigned</span>}</Td>
                      <Td>{Number(students)} / {arm.capacity}</Td>
                      <Td>{Number(students) >= arm.capacity ? <Pill tone="amber">Full</Pill> : <Pill tone="green">Open</Pill>}</Td>
                    </Tr>
                  ))
                )}
              </tbody>
            </Table>
          </TableWrap>
        </Panel>
      </div>

      <Panel title={`Subjects (${subjects.length})`}>
        <TableWrap>
          <Table>
            <thead><tr><Th>Subject</Th><Th>Code</Th><Th>Level</Th><Th>Stream</Th><Th>Type</Th></tr></thead>
            <tbody>
              {subjects.length === 0 ? (
                <EmptyRow colSpan={5}>No subjects yet. Subjects were created automatically for your levels during onboarding; add more above.</EmptyRow>
              ) : (
                subjects.map((sub) => (
                  <Tr key={sub.id}>
                    <Td className="font-semibold">{sub.name}</Td>
                    <Td className="font-mono text-xs">{sub.code}</Td>
                    <Td>{LEVELS[sub.level as keyof typeof LEVELS]?.label ?? sub.level}</Td>
                    <Td className="capitalize">{sub.stream}</Td>
                    <Td>{sub.isCore ? <Pill tone="green">Core</Pill> : <Pill tone="slate">Elective</Pill>}</Td>
                  </Tr>
                ))
              )}
            </tbody>
          </Table>
        </TableWrap>
      </Panel>

      <Panel title={`Subject assignments (${assignments.length})`} description="Links each subject to a class arm and the teacher who teaches it.">
        <TableWrap>
          <Table>
            <thead><tr><Th>Class arm</Th><Th>Subject</Th><Th>Teacher</Th>{canManage ? <Th /> : null}</tr></thead>
            <tbody>
              {assignments.length === 0 ? (
                <EmptyRow colSpan={canManage ? 4 : 3}>No subjects have been assigned to class arms yet.</EmptyRow>
              ) : (
                assignments.map(({ cs, armName, className, subjectName, subjectCode, teacherFirst, teacherLast }) => (
                  <Tr key={cs.id}>
                    <Td className="font-semibold">{className} {armName}</Td>
                    <Td>{subjectName} <span className="font-mono text-xs text-muted-foreground">({subjectCode})</span></Td>
                    <Td>{teacherFirst ? `${teacherLast ?? ""} ${teacherFirst}` : <span className="text-muted-foreground">Unassigned</span>}</Td>
                    {canManage ? (
                      <Td className="text-right">
                        <InlineAction action={removeClassSubjectAction} fields={{ slug, id: cs.id }} label="Remove" variant="ghost" />
                      </Td>
                    ) : null}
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
