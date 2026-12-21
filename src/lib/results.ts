import { and, asc, eq, inArray } from "drizzle-orm";
import type { AppDb } from "@/db";
import { academicSessions, arms, assessments, classes, reportCardPins, resultRemarks, schools, students, subjects, terms, type Student, type Term } from "@/db/schema";
import { gradeForScore, round1 } from "@/lib/grading";
import { gradingForLevel, type GradingMode, type LevelKey } from "@/lib/levels";

export interface ReportCardSubject {
  subjectId: string;
  subject: string;
  ca1: number | null;
  ca2: number | null;
  exam: number | null;
  total: number | null;
  grade: string;
  remark: string;
  classAverage: number | null;
  highest: number | null;
}

export interface ReportCardData {
  school: { id: string; name: string; motto: string; address: string; city: string; state: string; phone: string; email: string; logoUrl: string | null; primaryColor: string; secondaryColor: string; accentColor: string; admissionPattern: string };
  student: { id: string; name: string; admissionNumber: string; level: string; gender: string; dateOfBirth: string };
  className: string;
  armName: string;
  term: { id: string; name: string; sequence: number; startDate: string; endDate: string };
  session: string;
  gradingMode: GradingMode;
  subjects: ReportCardSubject[];
  totalScore: number;
  totalObtainable: number;
  average: number | null;
  position: number | null;
  positionOutOf: number;
  teacherComment: string;
  principalComment: string;
  attendancePresent: number;
  attendanceTotal: number;
  affective: { trait: string; rating: string }[];
  psychomotor: { trait: string; rating: string }[];
  publishedAt: string | null;
  status: string;
}

function roundOrNull(n: number | null | undefined) {
  return n === null || n === undefined ? null : round1(n);
}

function asRatings(v: unknown): { trait: string; rating: string }[] {
  if (Array.isArray(v)) {
    return v.map((x) => {
      if (x && typeof x === "object") {
        const o = x as Record<string, unknown>;
        return { trait: String(o.trait ?? o.skill ?? o.name ?? o.label ?? ""), rating: String(o.rating ?? o.value ?? "") };
      }
      return { trait: String(x), rating: "" };
    });
  }
  if (v && typeof v === "object") {
    return Object.entries(v as Record<string, unknown>).map(([trait, rating]) => ({ trait, rating: String(rating ?? "") }));
  }
  return [];
}

/** Load a complete, printable report card for one student and term. */
export async function loadReportCard(
  db: AppDb,
  schoolId: string,
  studentId: string,
  termId: string,
  opts: { includeUnpublished?: boolean } = {},
): Promise<ReportCardData | null> {
  const student = (await db.select().from(students).where(and(eq(students.id, studentId), eq(students.schoolId, schoolId))).limit(1))[0];
  if (!student) return null;
  const term = (await db.select().from(terms).where(and(eq(terms.id, termId), eq(terms.schoolId, schoolId))).limit(1))[0];
  if (!term) return null;
  const remark = (
    await db
      .select()
      .from(resultRemarks)
      .where(and(eq(resultRemarks.schoolId, schoolId), eq(resultRemarks.studentId, studentId), eq(resultRemarks.termId, termId)))
      .limit(1)
  )[0];
  if (!remark) return null;
  if (!opts.includeUnpublished && remark.status !== "published") return null;

  const [school, session, arm, cls] = await Promise.all([
    db.select().from(schools).where(eq(schools.id, schoolId)).limit(1).then((r) => r[0]),
    db.select().from(academicSessions).where(eq(academicSessions.id, term.sessionId)).limit(1).then((r) => r[0]),
    db.select().from(arms).where(eq(arms.id, remark.armId)).limit(1).then((r) => r[0]),
    remark.armId
      ? db.select().from(arms).where(eq(arms.id, remark.armId)).limit(1).then((r) => (r[0] ? db.select().from(classes).where(eq(classes.id, r[0].classId)).limit(1).then((c) => c[0]) : undefined))
      : Promise.resolve(undefined),
  ]);
  if (!school) return null;

  const level = student.level as LevelKey;
  const gradingMode = gradingForLevel(level);

  // All assessment rows for this arm + term, so we can compute subject averages and positions.
  const armRows = remark.armId
    ? await db.select().from(assessments).where(and(eq(assessments.schoolId, schoolId), eq(assessments.termId, termId), eq(assessments.armId, remark.armId)))
    : [];
  const mine = armRows.filter((r) => r.studentId === studentId);

  // If the arm has no rows for this student (e.g. data entered per subject without arm), fall back to the student's own rows.
  const ownRows = mine.length ? mine : await db.select().from(assessments).where(and(eq(assessments.schoolId, schoolId), eq(assessments.termId, termId), eq(assessments.studentId, studentId)));

  const subjectIds = Array.from(new Set(ownRows.map((r) => r.subjectId)));
  const subjectRows = subjectIds.length ? await db.select().from(subjects).where(and(eq(subjects.schoolId, schoolId), inArray(subjects.id, subjectIds))) : [];
  const subjectMap = new Map(subjectRows.map((s) => [s.id, s]));

  const subjectsOut: ReportCardSubject[] = ownRows
    .map((r) => {
      const total = r.total;
      const computed = total !== null && total !== undefined ? gradeForScore(total, gradingMode) : { grade: r.grade ?? "", remark: r.remark ?? "" };
      const peers = armRows.filter((p) => p.subjectId === r.subjectId && p.total !== null && p.total !== undefined);
      const peerTotals = peers.map((p) => p.total as number);
      return {
        subjectId: r.subjectId,
        subject: subjectMap.get(r.subjectId)?.name ?? "Subject",
        ca1: r.ca1 ?? null,
        ca2: r.ca2 ?? null,
        exam: r.exam ?? null,
        total,
        grade: r.grade || computed.grade,
        remark: r.remark || computed.remark,
        classAverage: peerTotals.length ? round1(peerTotals.reduce((a, b) => a + b, 0) / peerTotals.length) : null,
        highest: peerTotals.length ? Math.max(...peerTotals) : null,
      };
    })
    .sort((a, b) => a.subject.localeCompare(b.subject));

  // Position: rank every student in the arm by their average across recorded subjects.
  const byStudent = new Map<string, number[]>();
  for (const r of armRows) {
    if (r.total === null || r.total === undefined) continue;
    const arr = byStudent.get(r.studentId) ?? [];
    arr.push(r.total);
    byStudent.set(r.studentId, arr);
  }
  const averages = Array.from(byStudent.entries())
    .map(([sid, totals]) => ({ sid, avg: totals.reduce((a, b) => a + b, 0) / totals.length }))
    .sort((a, b) => b.avg - a.avg);
  const myIndex = averages.findIndex((a) => a.sid === studentId);
  const position = myIndex >= 0 ? myIndex + 1 : null;
  const gradedSubjects = subjectsOut.filter((s) => s.total !== null && s.total !== undefined);
  const totalScore = round1(gradedSubjects.reduce((a, s) => a + (s.total ?? 0), 0));
  const average = gradedSubjects.length ? round1(gradedSubjects.reduce((a, s) => a + (s.total ?? 0), 0) / gradedSubjects.length) : null;

  return {
    school: {
      id: school.id,
      name: school.name,
      motto: school.motto,
      address: school.address,
      city: school.city,
      state: school.state,
      phone: school.phone,
      email: school.email,
      logoUrl: school.logoUrl,
      primaryColor: school.primaryColor,
      secondaryColor: school.secondaryColor,
      accentColor: school.accentColor,
      admissionPattern: school.admissionPattern,
    },
    student: {
      id: student.id,
      name: [student.lastName, student.firstName, student.middleName].filter(Boolean).join(" "),
      admissionNumber: student.admissionNumber,
      level: student.level,
      gender: student.gender,
      dateOfBirth: student.dateOfBirth,
    },
    className: cls?.name ?? "",
    armName: arm?.name ?? "",
    term: { id: term.id, name: term.name, sequence: term.sequence, startDate: term.startDate, endDate: term.endDate },
    session: session?.name ?? "",
    gradingMode,
    subjects: subjectsOut,
    totalScore,
    totalObtainable: gradedSubjects.length * 100,
    average,
    position,
    positionOutOf: averages.length,
    teacherComment: remark.teacherComment ?? "",
    principalComment: remark.principalComment ?? "",
    attendancePresent: remark.attendancePresent ?? 0,
    attendanceTotal: remark.attendanceTotal ?? 0,
    affective: asRatings(remark.affectiveJson),
    psychomotor: asRatings(remark.psychomotorJson),
    publishedAt: remark.publishedAt ? new Date(remark.publishedAt).toISOString() : null,
    status: remark.status,
  };
}

/** Validate a result-checker scratch card (serial + PIN) for a school. Does not mark it used. */
export async function findPin(db: AppDb, schoolId: string, serial: string, pin: string) {
  const rows = await db
    .select()
    .from(reportCardPins)
    .where(and(eq(reportCardPins.schoolId, schoolId), eq(reportCardPins.serial, serial.toUpperCase()), eq(reportCardPins.pin, pin)))
    .limit(1);
  const row = rows[0];
  if (!row || row.status === "revoked") return null;
  return row;
}

/** List all published terms for a school (newest first) — used by results checkers and portals. */
export async function publishedTerms(db: AppDb, schoolId: string) {
  const rows = await db
    .select({ term: terms, session: academicSessions })
    .from(terms)
    .innerJoin(academicSessions, eq(academicSessions.id, terms.sessionId))
    .where(eq(terms.schoolId, schoolId))
    .orderBy(asc(terms.sequence));
  return rows;
}

/** Latest published result-card term for a student. */
export async function latestPublishedRemark(db: AppDb, schoolId: string, studentId: string) {
  const rows = await db
    .select()
    .from(resultRemarks)
    .where(and(eq(resultRemarks.schoolId, schoolId), eq(resultRemarks.studentId, studentId), eq(resultRemarks.status, "published")))
    .orderBy(asc(resultRemarks.publishedAt));
  return rows[rows.length - 1] ?? null;
}

export type { Student, Term };
