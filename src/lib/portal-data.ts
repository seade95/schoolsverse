import { and, eq, sql } from "drizzle-orm";
import { hashPassword } from "@/lib/auth/password";
import { getDb } from "@/db";
import { memberships, staff, studentGuardians, guardians, students, users } from "@/db/schema";
import type { TenantContext } from "@/lib/tenant";

/** Find or create a parent/guardian user + guardian row, and link to student. */
export async function linkGuardian(
  ctx: TenantContext,
  studentId: string,
  g: { firstName: string; lastName: string; relationship?: string; phone: string; email?: string; occupation?: string | null; address?: string | null },
  isPrimary = true,
): Promise<string> {
  const db = await getDb();
  const schoolId = ctx.school.id;
  let userId: string | null = null;
  const email = (g.email ?? "").trim().toLowerCase();
  if (email) {
    const existingUser = (await db.select().from(users).where(eq(users.email, email)).limit(1))[0];
    if (existingUser) {
      userId = existingUser.id;
      // Ensure they have a membership (and parent role) at this school.
      const mem = (
        await db
          .select()
          .from(memberships)
          .where(and(eq(memberships.schoolId, schoolId), eq(memberships.userId, userId)))
          .limit(1)
      )[0];
      if (!mem) {
        await db.insert(memberships).values({ id: crypto.randomUUID(), schoolId, userId, rolesJson: ["parent"], isActive: true });
      } else if (!mem.rolesJson.includes("parent")) {
        await db.update(memberships).set({ rolesJson: [...mem.rolesJson, "parent"], updatedAt: new Date() }).where(eq(memberships.id, mem.id));
      }
    } else {
      userId = crypto.randomUUID();
      const tempPassword = `Sv#${Math.random().toString(36).slice(2, 8)}${new Date().getFullYear()}`;
      await db.insert(users).values({
        id: userId,
        email,
        name: `${g.firstName} ${g.lastName}`.trim(),
        phone: g.phone,
        passwordHash: await hashPassword(tempPassword),
        emailVerifiedAt: new Date(),
      });
      await db.insert(memberships).values({ id: crypto.randomUUID(), schoolId, userId, rolesJson: ["parent"], isActive: true });
    }
  }

  // Try to reuse an existing guardian profile for this user/phone.
  let guardian = (
    userId
      ? await db
          .select()
          .from(guardians)
          .where(and(eq(guardians.schoolId, schoolId), eq(guardians.userId, userId)))
          .limit(1)
      : []
  )[0];
  if (!guardian) {
    const gid = crypto.randomUUID();
    await db.insert(guardians).values({
      id: gid,
      schoolId,
      userId,
      firstName: g.firstName,
      lastName: g.lastName,
      relationship: g.relationship || "Parent",
      phone: g.phone,
      email: email,
      occupation: g.occupation ?? "",
      address: g.address ?? "",
    });
    guardian = { id: gid } as typeof guardian;
  }
  const link = (
    await db
      .select()
      .from(studentGuardians)
      .where(and(eq(studentGuardians.studentId, studentId), eq(studentGuardians.guardianId, guardian!.id)))
      .limit(1)
  )[0];
  if (!link) {
    await db.insert(studentGuardians).values({ id: crypto.randomUUID(), schoolId, studentId, guardianId: guardian!.id, isPrimary });
  }
  return guardian!.id;
}

/** Create a staff member with portal login (email optional) and optional school membership role. */
export async function createStaffRecord(
  ctx: TenantContext,
  input: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    jobTitle: string;
    department?: string;
    qualification?: string;
    hireDate?: string;
    role?: string;
  },
): Promise<{ staffId: string; userId: string | null; tempPassword?: string }> {
  const db = await getDb();
  const schoolId = ctx.school.id;
  const staffId = crypto.randomUUID();
  const email = input.email.trim().toLowerCase();
  let userId: string | null = null;
  let tempPassword: string | undefined;
  if (email) {
    const existing = (await db.select().from(users).where(eq(users.email, email)).limit(1))[0];
    if (existing) {
      userId = existing.id;
    } else {
      userId = crypto.randomUUID();
      tempPassword = `Sv#${Math.random().toString(36).slice(2, 8)}${new Date().getFullYear()}`;
      await db.insert(users).values({
        id: userId,
        email,
        name: `${input.firstName} ${input.lastName}`.trim(),
        phone: input.phone,
        passwordHash: await hashPassword(tempPassword),
        emailVerifiedAt: new Date(),
      });
    }
    const mem = (await db.select().from(memberships).where(and(eq(memberships.schoolId, schoolId), eq(memberships.userId, userId))).limit(1))[0];
    const role = input.role || "teacher";
    if (!mem) {
      await db.insert(memberships).values({ id: crypto.randomUUID(), schoolId, userId, rolesJson: [role], isActive: true });
    } else if (!mem.rolesJson.includes(role)) {
      await db.update(memberships).set({ rolesJson: [...mem.rolesJson, role], updatedAt: new Date() }).where(eq(memberships.id, mem.id));
    }
  }
  const count = Number((await db.select({ n: sql<number>`count(*)` }).from(staff).where(eq(staff.schoolId, schoolId)))[0]?.n ?? 0);
  await db.insert(staff).values({
    id: staffId,
    schoolId,
    userId,
    staffNumber: `STF/${new Date().getFullYear()}/${String(count + 1).padStart(4, "0")}`,
    firstName: input.firstName,
    lastName: input.lastName,
    email,
    phone: input.phone,
    jobTitle: input.jobTitle,
    department: input.department ?? "",
    qualification: input.qualification ?? "",
    hireDate: input.hireDate || new Date().toISOString().slice(0, 10),
    status: "active",
  });
  return { staffId, userId, tempPassword };
}

/** Resolve the teacher's staff row and the arms/subjects they are assigned to. */
export async function teacherAssignments(ctx: TenantContext) {
  const db = await getDb();
  if (!ctx.user) return { staff: null, classSubjects: [], formArms: [] };
  const staffRow = (await db.select().from(staff).where(and(eq(staff.schoolId, ctx.school.id), eq(staff.userId, ctx.user.id))).limit(1))[0] ?? null;
  if (!staffRow) return { staff: null, classSubjects: [], formArms: [] };
  const [classSubjects, formArms] = await Promise.all([
    db.select().from((await import("@/db/schema")).classSubjects).where(and(eq((await import("@/db/schema")).classSubjects.schoolId, ctx.school.id), eq((await import("@/db/schema")).classSubjects.teacherId, staffRow.id))),
    db.select().from((await import("@/db/schema")).arms).where(and(eq((await import("@/db/schema")).arms.schoolId, ctx.school.id), eq((await import("@/db/schema")).arms.formTeacherId, staffRow.id))),
  ]);
  return { staff: staffRow, classSubjects, formArms };
}

/** Resolve the student row linked to the signed-in student user. */
export async function currentStudent(ctx: TenantContext) {
  if (!ctx.user) return null;
  const db = await getDb();
  const row = (await db.select().from(students).where(and(eq(students.schoolId, ctx.school.id), eq(students.userId, ctx.user.id))).limit(1))[0];
  return row ?? null;
}

/** Resolve all children linked to the signed-in parent user via guardians. */
export async function currentParentChildren(ctx: TenantContext) {
  if (!ctx.user) return [];
  const db = await getDb();
  const rows = await db
    .select({ student: students, guardianId: guardians.id, isPrimary: studentGuardians.isPrimary })
    .from(guardians)
    .innerJoin(studentGuardians, eq(studentGuardians.guardianId, guardians.id))
    .innerJoin(students, eq(students.id, studentGuardians.studentId))
    .where(and(eq(guardians.schoolId, ctx.school.id), eq(guardians.userId, ctx.user.id)));
  return rows;
}
