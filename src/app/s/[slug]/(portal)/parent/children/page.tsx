import Link from "next/link";
import { and, eq, inArray } from "drizzle-orm";
import { ArrowRight, HeartPulse, UserRound } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { currentParentChildren } from "@/lib/portal-data";
import { PageHeader } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Panel, Pill } from "@/components/portal/ui";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function ParentChildrenPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, "parent");
  const db = await getDb();
  const schoolId = ctx.school.id;
  const children = await currentParentChildren(ctx);
  const base = `/s/${slug}/parent`;

  const armIds = children.map((c) => c.student.armId).filter(Boolean) as string[];
  const [armRows, healthRows] = await Promise.all([
    armIds.length
      ? db
          .select({ id: s.arms.id, name: s.arms.name, className: s.classes.name, teacherFirst: s.staff.firstName, teacherLast: s.staff.lastName, teacherPhone: s.staff.phone })
          .from(s.arms)
          .innerJoin(s.classes, eq(s.classes.id, s.arms.classId))
          .leftJoin(s.staff, eq(s.staff.id, s.arms.formTeacherId))
          .where(and(eq(s.arms.schoolId, schoolId), inArray(s.arms.id, armIds)))
      : Promise.resolve([]),
    children.length
      ? db
          .select({ studentId: s.clinicVisits.studentId, diagnosis: s.clinicVisits.diagnosis, createdAt: s.clinicVisits.createdAt })
          .from(s.clinicVisits)
          .where(and(eq(s.clinicVisits.schoolId, schoolId), inArray(s.clinicVisits.studentId, children.map((c) => c.student.id))))
      : Promise.resolve([]),
  ]);
  const armMap = new Map(armRows.map((a) => [a.id, a]));
  const visitsByStudent = new Map<string, typeof healthRows>();
  for (const v of healthRows) {
    const list = visitsByStudent.get(v.studentId) ?? [];
    list.push(v);
    visitsByStudent.set(v.studentId, list);
  }

  return (
    <div className="space-y-6">
      <PageHeader title="My children" description={`${children.length} child${children.length === 1 ? "" : "ren"} linked to your parent account`} />

      {children.length === 0 ? (
        <Panel><p className="px-5 py-10 text-center text-sm text-muted-foreground">No children are linked to your account yet. Please contact the school office.</p></Panel>
      ) : (
        <div className="space-y-5">
          {children.map(({ student, isPrimary }) => {
            const arm = student.armId ? armMap.get(student.armId) : null;
            const visits = visitsByStudent.get(student.id) ?? [];
            return (
              <Panel
                key={student.id}
                title={<span className="inline-flex items-center gap-2"><UserRound className="h-4 w-4 text-[rgb(var(--brand))]" /> {student.firstName} {student.middleName ? `${student.middleName} ` : ""}{student.lastName}</span>}
                description={`${student.admissionNumber} · ${student.level.toUpperCase()}`}
                actions={
                  <>
                    {isPrimary ? <Pill tone="brand">Primary guardian</Pill> : <Pill tone="slate">Guardian</Pill>}
                    <Pill tone={student.status === "active" ? "green" : "slate"}>{student.status}</Pill>
                  </>
                }
              >
                <div className="grid gap-x-8 gap-y-3 p-5 text-sm sm:grid-cols-2 lg:grid-cols-3">
                  <div><p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Class arm</p><p className="font-semibold">{arm ? `${arm.className} ${arm.name}` : "Not assigned yet"}</p></div>
                  <div><p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Class teacher</p><p className="font-semibold">{arm?.teacherFirst ? `${arm.teacherLast} ${arm.teacherFirst}` : "—"}</p>{arm?.teacherPhone ? <p className="text-xs text-muted-foreground">{arm.teacherPhone}</p> : null}</div>
                  <div><p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Date of birth</p><p className="font-semibold">{formatDate(student.dateOfBirth)}</p></div>
                  <div><p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Gender</p><p className="font-semibold capitalize">{student.gender}</p></div>
                  <div><p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Admitted</p><p className="font-semibold">{formatDate(student.admissionDate)}</p></div>
                  <div><p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Stream</p><p className="font-semibold capitalize">{student.stream}</p></div>
                  {student.address ? <div className="sm:col-span-2 lg:col-span-3"><p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Home address</p><p>{student.address}</p></div> : null}
                </div>

                <div className="border-t px-5 py-4">
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground"><HeartPulse className="h-3.5 w-3.5" /> Health summary</p>
                  <div className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
                    <div><span className="text-muted-foreground">Blood group:</span> <strong>{student.bloodGroup || "—"}</strong></div>
                    <div><span className="text-muted-foreground">Genotype:</span> <strong>{student.genotype || "—"}</strong></div>
                    <div><span className="text-muted-foreground">Allergies:</span> <strong>{student.allergies || "None recorded"}</strong></div>
                    <div><span className="text-muted-foreground">Clinic visits:</span> <strong>{visits.length}</strong></div>
                  </div>
                  {student.medicalNotes ? <p className="mt-2 text-xs text-muted-foreground">{student.medicalNotes}</p> : null}
                </div>

                <div className="flex flex-wrap gap-2 border-t px-5 py-3">
                  <Button asChild variant="outline" size="sm"><Link href={`${base}/results?child=${student.id}`}>Report cards <ArrowRight /></Link></Button>
                  <Button asChild variant="outline" size="sm"><Link href={`${base}/fees?child=${student.id}`}>Fees & payments</Link></Button>
                  <Button asChild variant="ghost" size="sm"><Link href={`${base}/messages`}>Message a teacher</Link></Button>
                </div>
              </Panel>
            );
          })}
        </div>
      )}
    </div>
  );
}
