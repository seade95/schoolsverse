import { and, asc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { teacherAssignments } from "@/lib/portal-data";
import type { TenantContext } from "@/lib/tenant";

export interface TeacherArm {
  id: string;
  label: string;
  level: string;
  className: string;
  armName: string;
}

export interface TeacherPair {
  armId: string;
  subjectId: string;
  armLabel: string;
  level: string;
  subjectName: string;
  subjectCode: string;
}

export interface TeacherData {
  staff: typeof s.staff.$inferSelect | null;
  pairs: TeacherPair[];
  arms: TeacherArm[];
  /** All distinct arms this teacher can access (taught arms + form-teacher arms). */
  assignableArms: TeacherArm[];
}

/** Resolve the subjects/arms a teacher teaches plus arms they are form teacher of. */
export async function loadTeacherData(ctx: TenantContext): Promise<TeacherData> {
  const db = await getDb();
  const schoolId = ctx.school.id;
  const { staff, classSubjects, formArms } = await teacherAssignments(ctx);
  const taughtArmIds = Array.from(new Set(classSubjects.map((c) => c.armId)));
  const allArmIds = Array.from(new Set([...taughtArmIds, ...formArms.map((a) => a.id)]));
  if (!allArmIds.length) return { staff, pairs: [], arms: [], assignableArms: [] };

  const armRows = await db
    .select({ arm: s.arms, cls: s.classes })
    .from(s.arms)
    .innerJoin(s.classes, eq(s.classes.id, s.arms.classId))
    .where(and(eq(s.arms.schoolId, schoolId), inArray(s.arms.id, allArmIds)))
    .orderBy(asc(s.classes.sortOrder), asc(s.classes.name), asc(s.arms.name));
  const armMap = new Map(
    armRows.map((r) => [
      r.arm.id,
      { id: r.arm.id, label: `${r.cls.name} ${r.arm.name}`, level: r.cls.level, className: r.cls.name, armName: r.arm.name } satisfies TeacherArm,
    ]),
  );

  const subjectIds = Array.from(new Set(classSubjects.map((c) => c.subjectId)));
  const subjectRows = subjectIds.length
    ? await db.select().from(s.subjects).where(and(eq(s.subjects.schoolId, schoolId), inArray(s.subjects.id, subjectIds)))
    : [];
  const subjectMap = new Map(subjectRows.map((x) => [x.id, x]));

  const pairs: TeacherPair[] = [];
  for (const cs of classSubjects) {
    const arm = armMap.get(cs.armId);
    const sub = subjectMap.get(cs.subjectId);
    if (!arm || !sub) continue;
    pairs.push({ armId: arm.id, subjectId: sub.id, armLabel: arm.label, level: arm.level, subjectName: sub.name, subjectCode: sub.code });
  }
  pairs.sort((a, b) => a.armLabel.localeCompare(b.armLabel) || a.subjectName.localeCompare(b.subjectName));

  const arms = taughtArmIds.map((id) => armMap.get(id)).filter(Boolean) as TeacherArm[];
  arms.sort((a, b) => a.label.localeCompare(b.label));

  return { staff, pairs, arms, assignableArms: Array.from(armMap.values()) };
}
