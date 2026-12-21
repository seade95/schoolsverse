import { and, asc, desc, eq } from "drizzle-orm";
import type { AppDb } from "@/db";
import { academicSessions, arms, classes, terms } from "@/db/schema";

export interface TermOption {
  id: string;
  name: string;
  sequence: number;
  sessionId: string;
  sessionName: string;
  isCurrent: boolean;
  startDate: string;
  endDate: string;
  label: string;
}

export async function listTerms(db: AppDb, schoolId: string): Promise<TermOption[]> {
  const rows = await db
    .select({ term: terms, session: academicSessions })
    .from(terms)
    .innerJoin(academicSessions, eq(academicSessions.id, terms.sessionId))
    .where(eq(terms.schoolId, schoolId))
    .orderBy(desc(academicSessions.startDate), asc(terms.sequence));
  return rows.map((r) => ({
    id: r.term.id,
    name: r.term.name,
    sequence: r.term.sequence,
    sessionId: r.session.id,
    sessionName: r.session.name,
    isCurrent: r.term.isCurrent,
    startDate: r.term.startDate,
    endDate: r.term.endDate,
    label: `${r.session.name} · ${r.term.name}`,
  }));
}

export async function activeTerm(db: AppDb, schoolId: string): Promise<TermOption | null> {
  const all = await listTerms(db, schoolId);
  if (!all.length) return null;
  return all.find((t) => t.isCurrent) ?? all.find((t) => t.sessionName === String(new Date().getFullYear())) ?? all[0];
}

export interface ArmOption {
  id: string;
  label: string;
  classId: string;
  className: string;
  armName: string;
  level: string;
  formTeacherId: string | null;
  capacity: number;
}

export async function listArms(db: AppDb, schoolId: string): Promise<ArmOption[]> {
  const rows = await db
    .select({ arm: arms, cls: classes })
    .from(arms)
    .innerJoin(classes, eq(classes.id, arms.classId))
    .where(eq(arms.schoolId, schoolId))
    .orderBy(asc(classes.sortOrder), asc(classes.name), asc(arms.name));
  return rows.map((r) => ({
    id: r.arm.id,
    label: `${r.cls.name} ${r.arm.name}`,
    classId: r.cls.id,
    className: r.cls.name,
    armName: r.arm.name,
    level: r.cls.level,
    formTeacherId: r.arm.formTeacherId,
    capacity: r.arm.capacity,
  }));
}

export function studentName(s: { firstName: string; middleName?: string | null; lastName: string }) {
  return [s.lastName, s.firstName, s.middleName].filter(Boolean).join(" ");
}
