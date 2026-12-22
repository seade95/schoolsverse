import { eq } from "drizzle-orm";
import type { AppDb } from "./index";
import * as s from "./schema";
import { hashPassword } from "@/lib/auth/password";
import { LEVELS, DEFAULT_WEIGHTS, GRADE_BANDS, AFFECTIVE_TRAITS, PSYCHOMOTOR_SKILLS, type LevelKey } from "@/lib/levels";
import { computeScore, average, remarkForAverage, round1 } from "@/lib/grading";
import { randomDigits } from "@/lib/utils";
import { PALETTE } from "@/lib/design-tokens";

/* ----------------------------- deterministic RNG ----------------------------- */

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const uid = () => crypto.randomUUID();
const dateMs = (iso: string) => new Date(`${iso}T09:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (d: Date, days: number) => new Date(d.getTime() + days * 86400000);

async function chunkInsert<T>(db: AppDb, table: any, rows: T[], size = 40) {
  for (let i = 0; i < rows.length; i += size) {
    await db.insert(table).values(rows.slice(i, i + size) as any);
  }
}

/* ------------------------------- static content ------------------------------- */

export const DEMO_CREDENTIALS = {
  superAdmin: { email: "superadmin@schoolsverse.app", password: "SuperAdmin#2026", role: "super_admin" },
  admin: { email: "admin@sunrise.edu.ng", password: "Admin#2026", role: "school_admin" },
  principal: { email: "principal@sunrise.edu.ng", password: "Principal#2026", role: "principal" },
  vicePrincipal: { email: "vp@sunrise.edu.ng", password: "Vice#2026", role: "vice_principal" },
  bursar: { email: "bursar@sunrise.edu.ng", password: "Bursar#2026", role: "bursar" },
  registrar: { email: "registrar@sunrise.edu.ng", password: "Registrar#2026", role: "registrar" },
  librarian: { email: "librarian@sunrise.edu.ng", password: "Librarian#2026", role: "librarian" },
  teacher: { email: "teacher@sunrise.edu.ng", password: "Teacher#2026", role: "teacher" },
  student: { email: "student@sunrise.edu.ng", password: "Student#2026", role: "student" },
  parent: { email: "parent@sunrise.edu.ng", password: "Parent#2026", role: "parent" },
} as const;

const STUDENT_NAMES: [string, string, "male" | "female"][] = [
  // Adeyemi family (guardian 0 — demo parent)
  ["Tobi", "Adeyemi", "male"], // SS 2 A (demo student)
  ["Simi", "Adeyemi", "female"], // Primary 4 A (demo parent's second child)
  ["Kunle", "Adeyemi", "male"], // JSS 1 A
  ["Bisola", "Adeyemi", "female"], // KG 2 A
  // Okafor family (guardian 1)
  ["Chiamaka", "Okafor", "female"], // SS 2 A Science
  ["Emeka", "Okafor", "male"], // JSS 2 A
  ["Ngozi", "Okafor", "female"], // Primary 5 A
  ["Ifeanyi", "Okafor", "male"], // Nursery 2 A
  // Bello family (guardian 2)
  ["Aisha", "Bello", "female"], // SS 2 A Science
  ["Yusuf", "Bello", "male"], // JSS 3 A
  ["Fatima", "Bello", "female"], // Primary 6 A
  ["Ibrahim", "Bello", "male"], // Primary 2 A
  // Eze family (guardian 3)
  ["Somto", "Eze", "male"], // SS 2 A Commercial
  ["Adaeze", "Eze", "female"], // Primary 4 A
  ["Chinedu", "Eze", "male"], // JSS 1 A
  ["Ogechi", "Eze", "female"], // Nursery 1 A
  // Balogun family (guardian 4)
  ["Damilola", "Balogun", "female"], // SS 2 A Arts
  ["Seyi", "Balogun", "male"], // SS 1 A
  ["Kemi", "Balogun", "female"], // Primary 4 A
  ["Wale", "Balogun", "male"], // Creche A
  // Musa family (guardian 5)
  ["Zainab", "Musa", "female"], // SS 3 A
  ["Sadiq", "Musa", "male"], // JSS 1 A
  ["Hauwa", "Musa", "female"], // Primary 3 A
  ["Abdul", "Musa", "male"], // KG 1 A
  // Nwachukwu family (guardian 6)
  ["Uche", "Nwachukwu", "male"], // SS 3 A
  ["Nneka", "Nwachukwu", "female"], // Primary 6 A
  ["Obinna", "Nwachukwu", "male"], // JSS 2 A
  ["Chisom", "Nwachukwu", "female"], // Creche A
  // Oladipo family (guardian 7)
  ["Femi", "Oladipo", "male"], // SS 2 A Science
  ["Titilayo", "Oladipo", "female"], // Primary 5 A
  ["Bolu", "Oladipo", "male"], // Primary 1 A
  ["Ronke", "Oladipo", "female"], // KG 1 A
  // Ibrahim family (guardian 8)
  ["Maryam", "Ibrahim", "female"], // Primary 4 A
  ["Amina", "Ibrahim", "female"], // JSS 1 A
  ["Kabir", "Ibrahim", "male"], // Primary 3 A
  ["Zara", "Ibrahim", "female"], // Nursery 1 A
  // Ogunleye family (guardian 9)
  ["Ayomide", "Ogunleye", "male"], // SS 1 A
  ["Fiyin", "Ogunleye", "female"], // Primary 2 A
  ["Gbenga", "Ogunleye", "male"], // Primary 1 A
  ["Temiloluwa", "Ogunleye", "female"], // KG 2 A
];

const GUARDIAN_FAMILIES: { last: string; first: string; relationship: string; occupation: string; phone: string }[] = [
  { last: "Adeyemi", first: "Olumide", relationship: "Father", occupation: "Civil Engineer", phone: "0803 111 2201" },
  { last: "Okafor", first: "Ngozi", relationship: "Mother", occupation: "Nurse", phone: "0806 222 3302" },
  { last: "Bello", first: "Abdulrahman", relationship: "Father", occupation: "Bank Manager", phone: "0805 333 4403" },
  { last: "Eze", first: "Chidi", relationship: "Father", occupation: "Trader", phone: "0810 444 5504" },
  { last: "Balogun", first: "Yetunde", relationship: "Mother", occupation: "Fashion Designer", phone: "0703 555 6605" },
  { last: "Musa", first: "Suleiman", relationship: "Father", occupation: "Pharmacist", phone: "0808 666 7706" },
  { last: "Nwachukwu", first: "Ada", relationship: "Mother", occupation: "Lecturer", phone: "0802 777 8807" },
  { last: "Oladipo", first: "Tunde", relationship: "Father", occupation: "Accountant", phone: "0813 888 9908" },
  { last: "Ibrahim", first: "Hadiza", relationship: "Mother", occupation: "Doctor", phone: "0705 999 1009" },
  { last: "Ogunleye", first: "Segun", relationship: "Father", occupation: "Software Developer", phone: "0809 101 2010" },
];

const TEACHER_NAMES: [string, string, string][] = [
  ["Grace", "Adeola", "English Language"],
  ["Samuel", "Okoro", "Mathematics"],
  ["Amina", "Yakubu", "Basic Science"],
  ["Peter", "Olaoye", "Physics"],
  ["Ruth", "Danjuma", "Chemistry"],
  ["Ibrahim", "Lawal", "Biology"],
  ["Funke", "Adebayo", "Economics"],
  ["Chuka", "Nnamdi", "Computer Studies"],
  ["Blessing", "Etim", "Civic Education"],
  ["Musa", "Garba", "Agricultural Science"],
  ["Esther", "Udo", "Literature-in-English"],
  ["Daniel", "Ajayi", "Business Studies"],
  ["Halima", "Sani", "Early Years"],
  ["Victor", "Obi", "Social Studies"],
];

const STAFF_ADMIN: { key: keyof typeof DEMO_CREDENTIALS; first: string; last: string; title: string; dept: string }[] = [
  { key: "admin", first: "Kemi", last: "Adewale", title: "School Administrator", dept: "Administration" },
  { key: "principal", first: "Joseph", last: "Akande", title: "Principal", dept: "Administration" },
  { key: "vicePrincipal", first: "Rebecca", last: "Onuoha", title: "Vice Principal", dept: "Academics" },
  { key: "bursar", first: "Patience", last: "Eze", title: "Bursar", dept: "Finance" },
  { key: "registrar", first: "Yemi", last: "Fashola", title: "Registrar", dept: "Admissions" },
  { key: "librarian", first: "Mary", last: "Essien", title: "Librarian", dept: "Library" },
];

/* ------------------------------- plans ------------------------------- */

const PLAN_ROWS = [
  {
    code: "trial",
    name: "Free Trial",
    description: "Try every core module free for 14 days.",
    priceMonthly: 0,
    priceAnnual: 0,
    maxStudents: 60,
    features: ["14-day free trial", "Up to 60 students", "All core modules", "Branded school homepage", "Email support"],
    sortOrder: 0,
  },
  {
    code: "basic",
    name: "Basic",
    description: "For growing schools getting organised.",
    priceMonthly: 25000,
    priceAnnual: 250000,
    maxStudents: 300,
    features: ["Up to 300 students", "Students, staff & attendance", "Results & branded report cards", "Fees, invoices & receipts", "SMS & email announcements", "Website CMS"],
    sortOrder: 1,
  },
  {
    code: "pro",
    name: "Pro",
    description: "For established schools that want automation.",
    priceMonthly: 60000,
    priceAnnual: 600000,
    maxStudents: 1500,
    features: ["Up to 1,500 students", "Everything in Basic", "CBT & quiz engine", "Assignments & e-learning", "Analytics & bulk report cards", "Custom domain", "Parent–teacher messaging"],
    sortOrder: 2,
  },
  {
    code: "enterprise",
    name: "Enterprise",
    description: "For school groups and large institutions.",
    priceMonthly: 150000,
    priceAnnual: 1500000,
    maxStudents: 100000,
    features: ["Unlimited students", "Everything in Pro", "Priority onboarding & support", "Custom integrations & SSO", "Dedicated success manager", "99.9% uptime SLA"],
    sortOrder: 3,
  },
];

export async function ensurePlans(db: AppDb) {
  const existing = await db.select({ code: s.plans.code }).from(s.plans);
  const have = new Set(existing.map((e) => e.code));
  const missing = PLAN_ROWS.filter((p) => !have.has(p.code));
  if (missing.length) {
    await db.insert(s.plans).values(
      missing.map(({ features, ...p }) => ({ id: uid(), ...p, featuresJson: features, isActive: true })),
    );
  }
}

/* ------------------------------- demo school ------------------------------- */

export interface SeedResult {
  schoolId: string;
  slug: string;
  counts: Record<string, number>;
}

export async function seedDemoSchool(db: AppDb): Promise<SeedResult> {
  await ensurePlans(db);
  const now = new Date();
  const passwordCache = new Map<string, string>();
  const hash = async (pw: string) => {
    if (!passwordCache.has(pw)) passwordCache.set(pw, await hashPassword(pw));
    return passwordCache.get(pw)!;
  };

  // 1. Remove any previous demo school (cascades to all tenant tables)
  const existing = await db.select({ id: s.schools.id }).from(s.schools).where(eq(s.schools.slug, "demo"));
  if (existing[0]) {
    await db.delete(s.schools).where(eq(s.schools.id, existing[0].id));
  }

  const proPlan = (await db.select().from(s.plans).where(eq(s.plans.code, "pro")).limit(1))[0];
  const schoolId = uid();
  const rnd = mulberry32(20261220);

  /* ---------- users helper (upsert by email) ---------- */
  async function upsertUser(email: string, name: string, password: string, opts: { superAdmin?: boolean; phone?: string } = {}) {
    const found = (await db.select().from(s.users).where(eq(s.users.email, email)).limit(1))[0];
    const pw = await hash(password);
    if (found) {
      await db.update(s.users).set({ passwordHash: pw, name, emailVerifiedAt: found.emailVerifiedAt ?? now, isSuperAdmin: opts.superAdmin || found.isSuperAdmin, lockedUntil: null, failedLoginCount: 0, deletedAt: null }).where(eq(s.users.id, found.id));
      return found.id;
    }
    const id = uid();
    await db.insert(s.users).values({ id, email, name, passwordHash: pw, phone: opts.phone ?? "", isSuperAdmin: Boolean(opts.superAdmin), emailVerifiedAt: now });
    return id;
  }

  const superAdminId = await upsertUser(DEMO_CREDENTIALS.superAdmin.email, "Schoolsverse Super Admin", DEMO_CREDENTIALS.superAdmin.password, { superAdmin: true });

  /* ---------- school ---------- */
  await db.insert(s.schools).values({
    id: schoolId,
    name: "Sunrise Academy",
    slug: "demo",
    status: "active",
    ownerUserId: "",
    planId: proPlan?.id ?? null,
    planStatus: "active",
    trialEndsAt: addDays(now, 14),
    onboardingStep: 8,
    motto: "Knowledge, Character, Service",
    address: "12 Adeniyi Jones Avenue, Ikeja",
    city: "Lagos",
    state: "Lagos",
    phone: "+234 803 555 0142",
    email: "hello@sunrise.edu.ng",
    socialJson: { facebook: "https://facebook.com/sunriseacademy", instagram: "https://instagram.com/sunriseacademy", x: "https://x.com/sunriseacademy" },
    primaryColor: PALETTE.green700,
    secondaryColor: PALETTE.green800,
    accentColor: PALETTE.green500,
    timezone: "Africa/Lagos",
    currency: "NGN",
    calendarType: "terms",
    admissionPattern: "SA/{YEAR}/{SEQ:4}",
    weightsJson: { ...DEFAULT_WEIGHTS },
    modulesJson: { cbt: true, library: true, inventory: true, transport: true, hostel: true, health: true, discipline: true, payroll: false },
  });

  const allLevels: LevelKey[] = ["creche", "kg", "nursery", "primary", "jss", "sss"];
  await db.insert(s.schoolLevels).values(allLevels.map((l) => ({ id: uid(), schoolId, level: l })));

  /* ---------- academic session + terms ---------- */
  const sessionId = uid();
  await db.insert(s.academicSessions).values({ id: sessionId, schoolId, name: "2026/2027", startDate: "2026-09-07", endDate: "2027-07-23", isCurrent: true });
  const termDefs = [
    { name: "First Term", seq: 1, start: "2026-09-07", end: "2026-12-18", current: true },
    { name: "Second Term", seq: 2, start: "2027-01-11", end: "2027-04-02", current: false },
    { name: "Third Term", seq: 3, start: "2027-04-26", end: "2027-07-23", current: false },
  ];
  const terms = termDefs.map((t) => ({ id: uid(), schoolId, sessionId, name: t.name, sequence: t.seq, startDate: t.start, endDate: t.end, isCurrent: t.current }));
  await db.insert(s.terms).values(terms);
  const currentTerm = terms[0];

  /* ---------- staff / users ---------- */
  const teachers: { id: string; userId: string; first: string; last: string; name: string; subject: string; staffNumber: string }[] = [];
  for (let i = 0; i < TEACHER_NAMES.length; i++) {
    const [first, last, subject] = TEACHER_NAMES[i];
    const email = i === 0 ? DEMO_CREDENTIALS.teacher.email : `teacher${i + 1}@sunrise.edu.ng`;
    const userId = await upsertUser(email, `${first} ${last}`, DEMO_CREDENTIALS.teacher.password, { phone: `0803 200 30${String(i).padStart(2, "0")}` });
    teachers.push({ id: uid(), userId, first, last, name: `${first} ${last}`, subject, staffNumber: `SA/STF/${String(i + 1).padStart(3, "0")}` });
  }
  await db.insert(s.staff).values(
    teachers.map((t, i) => ({
      id: t.id,
      schoolId,
      userId: t.userId,
      staffNumber: t.staffNumber,
      firstName: t.first,
      lastName: t.last,
      email: i === 0 ? DEMO_CREDENTIALS.teacher.email : `teacher${i + 1}@sunrise.edu.ng`,
      phone: `0803 200 30${String(i).padStart(2, "0")}`,
      jobTitle: "Teacher",
      department: i < 6 ? "Junior & Senior Secondary" : i < 12 ? "Primary" : "Early Years",
      qualification: i % 3 === 0 ? "B.Ed" : i % 3 === 1 ? "B.Sc + PGDE" : "B.A + PGDE",
      hireDate: `20${15 + (i % 8)}-09-01`,
      status: "active" as const,
    })),
  );

  for (let i = 0; i < STAFF_ADMIN.length; i++) {
    const a = STAFF_ADMIN[i];
    const cred = DEMO_CREDENTIALS[a.key];
    const userId = await upsertUser(cred.email, `${a.first} ${a.last}`, cred.password);
    await db.insert(s.staff).values({
      id: uid(),
      schoolId,
      userId,
      staffNumber: `SA/ADM/${String(i + 1).padStart(3, "0")}`,
      firstName: a.first,
      lastName: a.last,
      email: cred.email,
      phone: `0803 300 40${String(i).padStart(2, "0")}`,
      jobTitle: a.title,
      department: a.dept,
      qualification: i % 2 ? "M.Ed" : "B.Sc",
      hireDate: `201${4 + i}-09-01`,
      status: "active",
    });
  }

  /* ---------- memberships ---------- */
  const membershipRows: { schoolId: string; userId: string; rolesJson: string[] }[] = [];
  const adminUserId = (await db.select({ id: s.users.id }).from(s.users).where(eq(s.users.email, DEMO_CREDENTIALS.admin.email)).limit(1))[0].id;
  membershipRows.push({ schoolId, userId: adminUserId, rolesJson: ["school_admin"] });
  for (const key of ["principal", "vicePrincipal", "bursar", "registrar", "librarian"] as const) {
    const u = (await db.select({ id: s.users.id }).from(s.users).where(eq(s.users.email, DEMO_CREDENTIALS[key].email)).limit(1))[0];
    membershipRows.push({ schoolId, userId: u.id, rolesJson: [DEMO_CREDENTIALS[key].role] });
  }
  for (const t of teachers) membershipRows.push({ schoolId, userId: t.userId, rolesJson: ["teacher"] });
  await db.insert(s.memberships).values(membershipRows.map((m) => ({ id: uid(), ...m, isActive: true })));
  await db.update(s.schools).set({ ownerUserId: adminUserId }).where(eq(s.schools.id, schoolId));

  /* ---------- classes & arms ---------- */
  const classRows: { id: string; schoolId: string; level: string; name: string; sortOrder: number }[] = [];
  const armRows: { id: string; schoolId: string; classId: string; name: string; capacity: number; formTeacherId: string | null }[] = [];
  const armByName = new Map<string, { id: string; classId: string; level: LevelKey; name: string; label: string }>();
  const multiArmClasses = new Set(["JSS 1", "JSS 2", "JSS 3", "SS 1", "SS 2", "SS 3", "Primary 4", "Primary 5", "Primary 6"]);
  let order = 0;
  let teacherCursor = 0;
  for (const level of allLevels) {
    for (const className of LEVELS[level].classes) {
      const cid = uid();
      classRows.push({ id: cid, schoolId, level, name: className, sortOrder: order++ });
      const armNames = multiArmClasses.has(className) ? ["A", "B"] : ["A"];
      for (const armName of armNames) {
        const aid = uid();
        const formTeacher = teachers[teacherCursor % teachers.length];
        teacherCursor++;
        armRows.push({ id: aid, schoolId, classId: cid, name: armName, capacity: 40, formTeacherId: formTeacher.id });
        armByName.set(`${className} ${armName}`, { id: aid, classId: cid, level, name: armName, label: `${className} ${armName}` });
      }
    }
  }
  await chunkInsert(db, s.classes, classRows);
  await chunkInsert(db, s.arms, armRows);

  /* ---------- subjects ---------- */
  const subjectRows: { id: string; schoolId: string; level: string; name: string; code: string; stream: "science" | "arts" | "commercial" | "general"; isCore: boolean }[] = [];
  const subjectByLevel = new Map<string, { id: string; name: string; code: string; stream: string; isCore: boolean }[]>();
  for (const level of allLevels) {
    const list: { id: string; name: string; code: string; stream: string; isCore: boolean }[] = [];
    for (const sub of LEVELS[level].subjects) {
      const row = { id: uid(), schoolId, level, name: sub.name, code: sub.code, stream: (sub.stream ?? "general") as "general", isCore: sub.core !== false };
      subjectRows.push(row);
      list.push(row);
    }
    subjectByLevel.set(level, list);
  }
  await chunkInsert(db, s.subjects, subjectRows);

  /* ---------- class subjects (arm ↔ subject ↔ teacher) ---------- */
  const classSubjectRows: { id: string; schoolId: string; armId: string; subjectId: string; teacherId: string }[] = [];
  const subjectsByArm = new Map<string, { id: string; name: string; code: string; teacherId: string }[]>();
  const sssSubjectCodes = new Set(["ENG", "MTH", "CIV", "BIO", "CHM", "PHY", "ECO", "GOV", "LIT", "COM", "ACC", "AGR", "CRS", "CMP"]);
  let subjTeacherCursor = 0;
  for (const arm of armByName.values()) {
    const levelSubs = subjectByLevel.get(arm.level) ?? [];
    const chosen = arm.level === "sss" ? levelSubs.filter((x) => sssSubjectCodes.has(x.code)) : levelSubs;
    const list: { id: string; name: string; code: string; teacherId: string }[] = [];
    for (const sub of chosen) {
      const teacher = teachers[subjTeacherCursor % teachers.length];
      subjTeacherCursor++;
      classSubjectRows.push({ id: uid(), schoolId, armId: arm.id, subjectId: sub.id, teacherId: teacher.id });
      list.push({ id: sub.id, name: sub.name, code: sub.code, teacherId: teacher.id });
    }
    subjectsByArm.set(arm.id, list);
  }
  await chunkInsert(db, s.classSubjects, classSubjectRows, 30);

  /* ---------- timetable (greedy, conflict-free) for 4 arms ---------- */
  const timetableArms = ["JSS 1 A", "JSS 2 A", "SS 2 A", "Primary 4 A"].map((n) => armByName.get(n)!).filter(Boolean);
  const periods = [
    { start: "08:00", end: "08:45" },
    { start: "08:45", end: "09:30" },
    { start: "10:00", end: "10:45" },
    { start: "10:45", end: "11:30" },
    { start: "12:00", end: "12:45" },
  ];
  const busyTeacher = new Set<string>();
  const busyArm = new Set<string>();
  const timetableRows: { id: string; schoolId: string; armId: string; dayOfWeek: number; startTime: string; endTime: string; subjectId: string; teacherId: string; room: string }[] = [];
  for (const arm of timetableArms) {
    const subs = subjectsByArm.get(arm.id) ?? [];
    let idx = 0;
    for (let day = 1; day <= 5; day++) {
      for (const p of periods) {
        let placed = false;
        for (let attempt = 0; attempt < subs.length && !placed; attempt++) {
          const sub = subs[idx % subs.length];
          idx++;
          const tKey = `${day}|${p.start}|${sub.teacherId}`;
          const aKey = `${day}|${p.start}|${arm.id}`;
          if (busyTeacher.has(tKey) || busyArm.has(aKey)) continue;
          busyTeacher.add(tKey);
          busyArm.add(aKey);
          timetableRows.push({ id: uid(), schoolId, armId: arm.id, dayOfWeek: day, startTime: p.start, endTime: p.end, subjectId: sub.id, teacherId: sub.teacherId, room: `${arm.label.split(" ").slice(0, 2).join(" ")} Room` });
          placed = true;
        }
      }
    }
  }
  await chunkInsert(db, s.timetableSlots, timetableRows, 30);

  /* ---------- guardians + students ---------- */
  const guardianRows: { id: string; userId: string; first: string; last: string; phone: string; email: string; relationship: string; occupation: string }[] = [];
  let guardian1UserId = "";
  for (let i = 0; i < GUARDIAN_FAMILIES.length; i++) {
    const g = GUARDIAN_FAMILIES[i];
    const email = i === 0 ? DEMO_CREDENTIALS.parent.email : `parent${i}@sunrise.edu.ng`;
    const userId = await upsertUser(email, `${g.first} ${g.last}`, DEMO_CREDENTIALS.parent.password, { phone: g.phone });
    if (i === 0) guardian1UserId = userId;
    await db.insert(s.memberships).values({ id: uid(), schoolId, userId, rolesJson: ["parent"], isActive: true });
    guardianRows.push({ id: uid(), userId, first: g.first, last: g.last, phone: g.phone, email, relationship: g.relationship, occupation: g.occupation });
  }
  await db.insert(s.guardians).values(guardianRows.map((g) => ({ id: g.id, schoolId, userId: g.userId, firstName: g.first, lastName: g.last, relationship: g.relationship, phone: g.phone, email: g.email, occupation: g.occupation, address: "Lagos, Nigeria" })));

  // Placement plan — one slot per student, in STUDENT_NAMES order
  const placements: { arm: string; stream?: "science" | "arts" | "commercial" | "general" }[] = [
    { arm: "SS 2 A", stream: "science" }, { arm: "Primary 4 A" }, { arm: "JSS 1 A" }, { arm: "KG 2 A" },
    { arm: "SS 2 A", stream: "science" }, { arm: "JSS 2 A" }, { arm: "Primary 5 A" }, { arm: "Nursery 2 A" },
    { arm: "SS 2 A", stream: "science" }, { arm: "JSS 3 A" }, { arm: "Primary 6 A" }, { arm: "Primary 2 A" },
    { arm: "SS 2 A", stream: "commercial" }, { arm: "Primary 4 A" }, { arm: "JSS 1 A" }, { arm: "Nursery 1 A" },
    { arm: "SS 2 A", stream: "arts" }, { arm: "SS 1 A", stream: "science" }, { arm: "Primary 4 A" }, { arm: "Creche A" },
    { arm: "SS 3 A", stream: "science" }, { arm: "JSS 1 A" }, { arm: "Primary 3 A" }, { arm: "KG 1 A" },
    { arm: "SS 3 A", stream: "science" }, { arm: "Primary 6 A" }, { arm: "JSS 2 A" }, { arm: "Creche A" },
    { arm: "SS 2 A", stream: "science" }, { arm: "Primary 5 A" }, { arm: "Primary 1 A" }, { arm: "KG 1 A" },
    { arm: "Primary 4 A" }, { arm: "JSS 1 A" }, { arm: "Primary 3 A" }, { arm: "Nursery 1 A" },
    { arm: "SS 1 A", stream: "commercial" }, { arm: "Primary 2 A" }, { arm: "Primary 1 A" }, { arm: "KG 2 A" },
  ];

  const students: {
    id: string; first: string; last: string; gender: "male" | "female"; admissionNumber: string;
    level: LevelKey; classId: string; armId: string; armLabel: string; stream: "science" | "arts" | "commercial" | "general"; guardianIdx: number; dob: string;
  }[] = [];
  const studentUserId = await upsertUser(DEMO_CREDENTIALS.student.email, "Tobi Adeyemi", DEMO_CREDENTIALS.student.password);
  await db.insert(s.memberships).values({ id: uid(), schoolId, userId: studentUserId, rolesJson: ["student"], isActive: true });

  for (let i = 0; i < STUDENT_NAMES.length; i++) {
    const [first, last, gender] = STUDENT_NAMES[i];
    const arm = armByName.get(placements[i].arm)!;
    const guardianIdx = Math.max(0, GUARDIAN_FAMILIES.findIndex((g) => g.last === last));
    const birthYear = arm.level === "creche" ? 2023 + (i % 2) : arm.level === "kg" ? 2020 : arm.level === "nursery" ? 2019 : arm.level === "primary" ? 2018 - (parseInt((placements[i].arm.match(/\d+/) ?? ["1"])[0], 10) - 1) : arm.level === "jss" ? 2013 + (3 - parseInt((placements[i].arm.match(/\d+/) ?? ["1"])[0], 10)) : 2010 + (3 - parseInt((placements[i].arm.match(/\d+/) ?? ["1"])[0], 10));
    const admissionNumber = `SA/2026/${String(i + 1).padStart(4, "0")}`;
    students.push({
      id: uid(),
      first,
      last,
      gender,
      admissionNumber,
      level: arm.level,
      classId: arm.classId,
      armId: arm.id,
      armLabel: arm.label,
      stream: arm.level === "sss" ? placements[i].stream ?? "science" : "general",
      guardianIdx,
      dob: `${birthYear}-${String(((i * 3) % 12) + 1).padStart(2, "0")}-${String(((i * 5) % 27) + 1).padStart(2, "0")}`,
    });
  }

  const studentRows = students.map((st, i) => ({
    id: st.id,
    schoolId,
    admissionNumber: st.admissionNumber,
    userId: i === 0 ? studentUserId : null,
    firstName: st.first,
    middleName: "",
    lastName: st.last,
    gender: st.gender,
    dateOfBirth: st.dob,
    level: st.level,
    classId: st.classId,
    armId: st.armId,
    stream: st.stream,
    address: "Lagos, Nigeria",
    bloodGroup: ["O+", "A+", "B+", "AB+", "O-"][i % 5],
    genotype: i % 4 === 0 ? "AS" : "AA",
    allergies: i % 9 === 0 ? "Mild peanut allergy" : "",
    status: "active" as const,
    admissionDate: i < 12 ? "2026-09-07" : "2025-09-08",
    createdBy: adminUserId,
  }));
  await chunkInsert(db, s.students, studentRows, 20);

  const linkRows: { id: string; schoolId: string; studentId: string; guardianId: string; isPrimary: boolean }[] = [];
  for (const st of students) {
    const g = guardianRows[st.guardianIdx];
    linkRows.push({ id: uid(), schoolId, studentId: st.id, guardianId: g.id, isPrimary: true });
    // second parent (spouse) for some families
    if (st.guardianIdx % 3 === 0) {
      const other = guardianRows[(st.guardianIdx + 1) % guardianRows.length];
      linkRows.push({ id: uid(), schoolId, studentId: st.id, guardianId: other.id, isPrimary: false });
    }
  }
  await chunkInsert(db, s.studentGuardians, linkRows, 30);

  const demoStudent = students[0];
  const demoSecondChild = students[1];

  /* ---------- attendance: last 12 weekdays ending 2026-12-18 ---------- */
  const schoolDays: string[] = [];
  let cursor = new Date("2026-12-18T09:00:00Z");
  while (schoolDays.length < 12) {
    const dow = cursor.getUTCDay();
    if (dow !== 0 && dow !== 6) schoolDays.push(iso(cursor));
    cursor = addDays(cursor, -1);
  }
  schoolDays.reverse();
  const attendanceRows: { id: string; schoolId: string; armId: string; studentId: string; date: string; status: "present" | "absent" | "late" | "excused"; note: string; markedBy: string | null }[] = [];
  for (const st of students) {
    const arm = armRows.find((a) => a.id === st.armId);
    for (const day of schoolDays) {
      const r = rnd();
      const status = r < 0.84 ? "present" : r < 0.92 ? "absent" : r < 0.97 ? "late" : "excused";
      attendanceRows.push({ id: uid(), schoolId, armId: st.armId, studentId: st.id, date: day, status, note: status === "excused" ? "Medical appointment" : "", markedBy: arm?.formTeacherId ?? null });
    }
  }
  await chunkInsert(db, s.attendanceRecords, attendanceRows, 60);

  /* ---------- assessments + result remarks ---------- */
  const weights = { ...DEFAULT_WEIGHTS };
  const assessmentRows: Record<string, unknown>[] = [];
  const remarkRows: Record<string, unknown>[] = [];
  const abilityByStudent = new Map<string, number>();
  students.forEach((st, i) => abilityByStudent.set(st.id, 0.5 + ((i * 37) % 45) / 100));

  for (const arm of armByName.values()) {
    const armStudents = students.filter((st) => st.armId === arm.id);
    if (!armStudents.length) continue;
    const mode = LEVELS[arm.level].grading;
    const subs = subjectsByArm.get(arm.id) ?? [];
    const armStatus: "draft" | "submitted" | "approved" | "published" =
      arm.label === "SS 3 A" ? "draft" : arm.label === "JSS 3 A" ? "submitted" : arm.label === "JSS 1 A" ? "approved" : "published";

    if (mode !== "developmental") {
      for (const st of armStudents) {
        const ability = abilityByStudent.get(st.id)!;
        for (const sub of subs) {
          const roll = (max: number, spread: number) => {
            const raw = ability + (rnd() - 0.5) * spread;
            return Math.max(0, Math.min(max, Math.round(raw * max)));
          };
          const input = { ca1: roll(weights.ca1, 0.35), ca2: roll(weights.ca2, 0.35), exam: roll(weights.exam, 0.4) };
          const res = computeScore(input, weights, mode);
          assessmentRows.push({
            id: uid(), schoolId, termId: currentTerm.id, armId: arm.id, subjectId: sub.id, studentId: st.id,
            ca1: input.ca1, ca2: input.ca2, exam: input.exam, total: res.total, grade: res.grade, remark: res.remark,
            enteredBy: sub.teacherId, createdAt: dateMs("2026-12-10"), updatedAt: dateMs("2026-12-12"),
          });
        }
      }
    }
    for (const st of armStudents) {
      const ability = abilityByStudent.get(st.id)!;
      const affective: Record<string, string> = {};
      const psychomotor: Record<string, string> = {};
      if (mode === "developmental") {
        for (const sub of subs) affective[sub.name] = String(Math.max(1, Math.min(4, Math.round(ability * 4 + (rnd() - 0.5) * 1.4))));
        for (const trait of AFFECTIVE_TRAITS.slice(0, 5)) affective[trait] = String(Math.max(1, Math.min(4, Math.round(ability * 4 + (rnd() - 0.5) * 1.2))));
      } else {
        const grades = ["A", "B", "C", "D", "E"];
        for (const trait of AFFECTIVE_TRAITS) affective[trait] = grades[Math.max(0, Math.min(4, Math.floor((1 - ability) * 6 + rnd() * 2)))];
        for (const skill of PSYCHOMOTOR_SKILLS) psychomotor[skill] = grades[Math.max(0, Math.min(4, Math.floor((1 - ability) * 6 + rnd() * 2)))];
      }
      const comment = remarkForAverage(ability * 100);
      remarkRows.push({
        id: uid(), schoolId, termId: currentTerm.id, studentId: st.id, armId: arm.id,
        teacherComment: mode === "developmental" ? `${st.first} is a delightful learner who participates happily in class activities. ${comment}` : comment,
        principalComment: "Keep up the good work and continue to make Sunrise Academy proud.",
        affectiveJson: affective, psychomotorJson: psychomotor,
        attendancePresent: attendanceRows.filter((a) => a.studentId === st.id && a.status !== "absent").length,
        attendanceTotal: schoolDays.length,
        status: armStatus,
        publishedAt: armStatus === "published" ? dateMs("2026-12-16") : null,
        publishedBy: armStatus === "published" ? adminUserId : null,
        createdAt: dateMs("2026-12-14"), updatedAt: dateMs("2026-12-16"),
      });
    }
  }
  await chunkInsert(db, s.assessments, assessmentRows, 60);
  await chunkInsert(db, s.resultRemarks, remarkRows, 40);

  /* ---------- report card pins ---------- */
  const pinRows: Record<string, unknown>[] = [];
  for (let i = 1; i <= 24; i++) {
    pinRows.push({ id: uid(), schoolId, termId: currentTerm.id, serial: `SV-DEMO-${String(i).padStart(4, "0")}`, pin: randomDigits(8), status: "unused" });
  }
  await chunkInsert(db, s.reportCardPins, pinRows, 30);

  /* ---------- fees ---------- */
  const feePlan: Record<LevelKey, [string, number][]> = {
    creche: [["Tuition", 60000], ["Development Levy", 8000], ["Feeding", 15000], ["Learning Materials", 7000]],
    kg: [["Tuition", 55000], ["Development Levy", 8000], ["Feeding", 12000], ["Learning Materials", 6000]],
    nursery: [["Tuition", 50000], ["Development Levy", 8000], ["Feeding", 12000], ["Learning Materials", 5000]],
    primary: [["Tuition", 70000], ["Development Levy", 10000], ["ICT Levy", 8000], ["Sports Levy", 5000], ["Books & Stationery", 7000]],
    jss: [["Tuition", 95000], ["Development Levy", 10000], ["ICT Levy", 10000], ["Sports Levy", 5000], ["Laboratory Levy", 5000]],
    sss: [["Tuition", 120000], ["Development Levy", 12000], ["ICT Levy", 10000], ["Sports Levy", 5000], ["Laboratory Levy", 8000]],
  };
  const feeRows: Record<string, unknown>[] = [];
  const feeByLevel = new Map<string, [string, number][]>();
  for (const level of allLevels) {
    feeByLevel.set(level, feePlan[level]);
    for (const [name, amount] of feePlan[level]) {
      feeRows.push({ id: uid(), schoolId, termId: currentTerm.id, level, name, amount, isMandatory: true });
    }
  }
  await chunkInsert(db, s.feeStructures, feeRows, 40);

  await db.insert(s.discounts).values([
    { id: uid(), schoolId, name: "Sibling Discount", type: "percent", value: 5, code: "SIBLING", description: "5% off tuition for second and subsequent children in the same family.", isActive: true },
    { id: uid(), schoolId, name: "Staff Ward Scholarship", type: "percent", value: 25, code: "STAFF25", description: "25% scholarship for children of staff members.", isActive: true },
    { id: uid(), schoolId, name: "Indigent Bursary", type: "fixed", value: 20000, code: "BURSARY", description: "Fixed ₦20,000 bursary award.", isActive: true },
  ]);

  // first child per guardian pays full; subsequent children get 5% sibling discount
  const seenGuardians = new Set<number>();
  const invoiceRows: Record<string, unknown>[] = [];
  const paymentRows: Record<string, unknown>[] = [];
  let paySeq = 1;
  students.forEach((st, i) => {
    const items = (feeByLevel.get(st.level) ?? []).map(([name, amount]) => ({ name, amount }));
    const subtotal = items.reduce((a, b) => a + b.amount, 0);
    const isSibling = seenGuardians.has(st.guardianIdx);
    seenGuardians.add(st.guardianIdx);
    const discount = isSibling ? Math.round(subtotal * 0.05) : 0;
    const total = subtotal - discount;
    const invId = uid();
    const mode = i % 9;
    const paid = mode <= 5 ? total : mode <= 7 ? Math.round(total * 0.5) : 0;
    const status = paid >= total ? "paid" : paid > 0 ? "partial" : "unpaid";
    invoiceRows.push({
      id: invId, schoolId, studentId: st.id, termId: currentTerm.id, reference: `INV-2026-${String(i + 1).padStart(4, "0")}`,
      itemsJson: items, subtotal, discount, total, amountPaid: paid, status, dueDate: "2026-09-30", createdBy: adminUserId,
      createdAt: dateMs("2026-09-07"), updatedAt: dateMs("2026-10-05"),
    });
    if (paid > 0) {
      paymentRows.push({
        id: uid(), schoolId, invoiceId: invId, studentId: st.id, amount: paid,
        method: i % 3 === 0 ? "paystack" : i % 3 === 1 ? "bank_transfer" : "cash",
        reference: `PAY-2026-${String(paySeq++).padStart(4, "0")}`, providerRef: i % 3 === 0 ? `PSK-${uid().slice(0, 8)}` : null,
        status: "success", paidAt: dateMs(i % 2 ? "2026-09-15" : "2026-09-22"), recordedBy: adminUserId, notes: "", createdAt: dateMs("2026-09-15"),
      });
    }
  });
  await chunkInsert(db, s.invoices, invoiceRows, 30);
  await chunkInsert(db, s.payments, paymentRows, 30);

  await db.insert(s.expenses).values([
    { id: uid(), schoolId, category: "Salaries", description: "November 2026 staff salaries", amount: 2850000, date: "2026-11-28", recordedBy: adminUserId },
    { id: uid(), schoolId, category: "Utilities", description: "Diesel for generator (November)", amount: 420000, date: "2026-11-12", recordedBy: adminUserId },
    { id: uid(), schoolId, category: "Maintenance", description: "Science laboratory equipment repair", amount: 165000, date: "2026-11-19", recordedBy: adminUserId },
    { id: uid(), schoolId, category: "Stationery", description: "Exam papers and printing", amount: 98000, date: "2026-12-01", recordedBy: adminUserId },
    { id: uid(), schoolId, category: "Transport", description: "School bus servicing and fuel", amount: 210000, date: "2026-11-22", recordedBy: adminUserId },
    { id: uid(), schoolId, category: "Events", description: "Inter-house sports kits and medals", amount: 185000, date: "2026-11-30", recordedBy: adminUserId },
  ]);

  /* ---------- communication & content ---------- */
  await db.insert(s.announcements).values([
    { id: uid(), schoolId, title: "First Term Report Cards Ready", body: "Dear parents, the First Term 2026/2027 report cards are now available on the parent portal. You can also check results with your scratch card PIN at /s/demo/check-result. Thank you for your continued partnership.", audienceRolesJson: ["parent", "student", "teacher"], pinned: true, authorId: adminUserId, publishedAt: dateMs("2026-12-16") },
    { id: uid(), schoolId, title: "Christmas Carol & End-of-Term Party", body: "Join us on Friday, 18th December 2026 at 10:00 AM in the school hall for our Christmas carol service and end-of-term party. Students should come in their house colours.", audienceRolesJson: ["parent", "student", "teacher", "school_admin"], pinned: false, authorId: adminUserId, publishedAt: dateMs("2026-12-08") },
    { id: uid(), schoolId, title: "Staff Meeting — Results Approval", body: "All form teachers and subject teachers should submit their score sheets before Monday, 14th December. The academic board meets on Tuesday to approve and publish results.", audienceRolesJson: ["teacher", "school_admin", "principal"], pinned: false, authorId: adminUserId, publishedAt: dateMs("2026-12-05") },
    { id: uid(), schoolId, title: "Second Term Resumption", body: "Second Term resumes on Monday, 11th January 2027. Fee invoices for the term will be available on the portal from 4th January.", audienceRolesJson: ["parent", "student", "teacher", "school_admin"], pinned: false, authorId: adminUserId, publishedAt: dateMs("2026-12-01") },
  ]);

  await db.insert(s.events).values([
    { id: uid(), schoolId, title: "Christmas Carol Service", description: "An evening of carols, drama and thanksgiving by our choir and drama club.", startsAt: dateMs("2026-12-18"), endsAt: new Date("2026-12-18T13:00:00Z"), location: "School Hall", coverImage: "/images/gallery-arts.jpg", audience: "all", createdBy: adminUserId },
    { id: uid(), schoolId, title: "Second Term Resumption", description: "All students resume for the Second Term of the 2026/2027 academic session.", startsAt: dateMs("2027-01-11"), location: "All classrooms", coverImage: "/images/about-school.jpg", audience: "all", createdBy: adminUserId },
    { id: uid(), schoolId, title: "Inter-House Sports Festival", description: "A day of athletics, football and cultural displays across the four houses.", startsAt: dateMs("2027-02-19"), location: "School Sports Field", coverImage: "/images/gallery-sports.jpg", audience: "all", createdBy: adminUserId },
    { id: uid(), schoolId, title: "Open Day & Parent–Teacher Conference", description: "Meet your child's teachers and review their progress for the term.", startsAt: dateMs("2027-03-12"), location: "School Auditorium", coverImage: "/images/portal-parent.jpg", audience: "parents", createdBy: adminUserId },
    { id: uid(), schoolId, title: "WAEC Mock Examination (SS 3)", description: "Mock exams for SS 3 students ahead of WAEC and NECO registrations.", startsAt: dateMs("2027-02-08"), location: "Exam Hall", coverImage: "/images/level-sss.jpg", audience: "students", createdBy: adminUserId },
  ]);

  await db.insert(s.newsPosts).values([
    { id: uid(), schoolId, title: "Sunrise Academy Wins State Science Olympiad", slug: "state-science-olympiad-win", excerpt: "Our SS 2 science team brought home gold at the Lagos State Science Olympiad finals.", body: "Our team of four SS 2 students represented Sunrise Academy at the Lagos State Science Olympiad held at the University of Lagos.\n\nAfter three rounds of theory, practical and rapid-fire questions, our team emerged overall winners among 48 participating schools. The students received a trophy, medals and a ₦500,000 science equipment grant for the school.\n\nWe congratulate the students, their coaches Mr Peter Olaoye and Mrs Ruth Danjuma, and the Science Department on this outstanding achievement.", coverImage: "/images/news-science.jpg", status: "published", publishedAt: dateMs("2026-11-24"), authorId: adminUserId, seoTitle: "Sunrise Academy wins State Science Olympiad", seoDescription: "SS 2 science team brings home gold from the Lagos State Science Olympiad." },
    { id: uid(), schoolId, title: "New ICT Laboratory Commissioned", slug: "new-ict-lab-commissioned", excerpt: "Forty new computers and a secure network now power our coding and CBT classes.", body: "Sunrise Academy has commissioned a fully refurbished ICT laboratory with 40 new desktop computers, interactive displays and a secure network.\n\nThe lab supports our Computer Studies curriculum from Primary 4 through SS 3, coding club sessions and all computer-based tests. The PTA and the board of governors contributed to this project.", coverImage: "/images/news-ict.jpg", status: "published", publishedAt: dateMs("2026-11-10"), authorId: adminUserId, seoTitle: "", seoDescription: "" },
    { id: uid(), schoolId, title: "Reading Week: Raising a Generation of Readers", slug: "reading-week-2026", excerpt: "Authors, storytellers and book drives made our annual reading week unforgettable.", body: "Our annual Reading Week brought authors, storytellers and a book drive to the school.\n\nSenior students partnered with Primary 1 pupils for a reading buddy programme, while the library added 250 new titles to its collection. Parents donated over 400 books during the book drive.", coverImage: "/images/news-reading.jpg", status: "published", publishedAt: dateMs("2026-10-28"), authorId: adminUserId, seoTitle: "", seoDescription: "" },
    { id: uid(), schoolId, title: "Five Tips to Help Your Child Prepare for Exams", slug: "five-tips-exam-prep", excerpt: "Simple, practical ways parents can support effective revision at home.", body: "Exam season can be stressful for children. Here are five simple ways to help:\n\n1. Create a quiet, consistent revision spot.\n2. Break revision into 25-minute focused blocks with short breaks.\n3. Ask your child to teach you a topic — it is the best test of understanding.\n4. Encourage sleep and proper meals over late-night cramming.\n5. Praise effort and progress, not just scores.", coverImage: "/images/news-exam-prep.jpg", status: "published", publishedAt: dateMs("2026-12-02"), authorId: adminUserId, seoTitle: "", seoDescription: "" },
  ]);

  await db.insert(s.galleryItems).values([
    { id: uid(), schoolId, title: "Primary pupils in class", imageUrl: "/images/level-primary.jpg", category: "Classrooms", sortOrder: 1 },
    { id: uid(), schoolId, title: "Science laboratory session", imageUrl: "/images/level-sss.jpg", category: "Facilities", sortOrder: 2 },
    { id: uid(), schoolId, title: "Early years play time", imageUrl: "/images/level-kg.jpg", category: "Early Years", sortOrder: 3 },
    { id: uid(), schoolId, title: "Junior secondary classroom", imageUrl: "/images/level-jss.jpg", category: "Classrooms", sortOrder: 4 },
    { id: uid(), schoolId, title: "Nursery creative arts", imageUrl: "/images/level-nursery.jpg", category: "Early Years", sortOrder: 5 },
    { id: uid(), schoolId, title: "Creche sensory play", imageUrl: "/images/level-creche.jpg", category: "Early Years", sortOrder: 6 },
    { id: uid(), schoolId, title: "Graduation day", imageUrl: "/images/gallery-graduation.jpg", category: "Events", sortOrder: 7 },
    { id: uid(), schoolId, title: "Inter-house sports", imageUrl: "/images/gallery-sports.jpg", category: "Events", sortOrder: 8 },
  ]);

  await db.insert(s.testimonials).values([
    { id: uid(), schoolId, author: "Mrs. Funmilayo Akinbode", role: "Parent, Primary 4", quote: "The parent portal has changed everything for us. I pay fees from my phone, see my daughter's attendance and read her report card the day it is published.", sortOrder: 1 },
    { id: uid(), schoolId, author: "Mr. Emeka Nwosu", role: "Parent, SS 2", quote: "No more queueing at the bursary for two hours. The invoice is clear, the receipt is instant and the reminders are helpful.", sortOrder: 2 },
    { id: uid(), schoolId, author: "Sandra Ojo", role: "Alumna, Class of 2024", quote: "Sunrise gave me discipline, confidence and teachers who truly cared. I got straight A's in WAEC and I'm now studying Medicine.", sortOrder: 3 },
  ]);

  await db.insert(s.faqs).values([
    { id: uid(), schoolId, question: "How do I apply for admission?", answer: "Click the Apply Online button at the top of this page, fill the level-aware application form and upload any required documents. You can track your application status with your reference number.", sortOrder: 1 },
    { id: uid(), schoolId, question: "What levels do you offer?", answer: "We offer Creche, Kindergarten, Nursery, Primary (1–6), Junior Secondary (JSS 1–3) and Senior Secondary (SS 1–3) with Science, Arts and Commercial streams.", sortOrder: 2 },
    { id: uid(), schoolId, question: "How do I pay school fees?", answer: "Fees can be paid securely online (Paystack or Flutterwave) from the parent portal, by bank transfer with proof uploaded on the portal, or at the bursary. Receipts are generated automatically.", sortOrder: 3 },
    { id: uid(), schoolId, question: "When are report cards released?", answer: "Report cards are published on the parent and student portals a few days after the academic board approves results at the end of each term.", sortOrder: 4 },
    { id: uid(), schoolId, question: "Do you provide school transport?", answer: "Yes. We operate air-conditioned buses on three routes across Ikeja, Agege and Surulere. Parents can enrol their children during admission or through the registrar's office.", sortOrder: 5 },
  ]);

  await db.insert(s.cmsContent).values([
    { id: uid(), schoolId, section: "hero", contentJson: { title: "Raising confident, curious and caring learners", subtitle: "From Creche to Senior Secondary, Sunrise Academy blends a rich Nigerian curriculum with modern, technology-enabled learning.", ctaLabel: "Apply for admission", ctaHref: "/apply" }, isPublished: true },
    { id: uid(), schoolId, section: "about", contentJson: { title: "A school built on knowledge, character and service", body: "Founded in 2004, Sunrise Academy has grown from a small nursery into a thriving all-through school serving over 400 learners. Our teachers are trained, caring and committed to helping every child discover their strengths.\n\nWe combine the Nigerian National Curriculum with project-based learning, digital literacy and strong pastoral care. Our graduates go on to excel in WAEC, NECO and universities around the world." }, isPublished: true },
    { id: uid(), schoolId, section: "why", contentJson: { items: ["Experienced, certified teachers", "Small class sizes with caring form teachers", "Safe, secure and well-equipped campus", "Strong WAEC and NECO results", "Digital report cards and parent portal", "Rich co-curricular and sports programme"] }, isPublished: true },
    { id: uid(), schoolId, section: "facilities", contentJson: { items: ["Modern ICT laboratory", "Well-stocked library", "Science and home economics labs", "Astro-turf football pitch and sports field", "Music and creative arts studio", "Sick bay with qualified nurse"] }, isPublished: true },
    { id: uid(), schoolId, section: "seo", contentJson: { title: "Sunrise Academy, Ikeja — Creche, Primary & Secondary School in Lagos", description: "Sunrise Academy in Ikeja, Lagos offers Creche, Kindergarten, Nursery, Primary and Secondary education with strong WAEC results, modern facilities and a parent portal." }, isPublished: true },
  ]);

  await db.insert(s.contactMessages).values([
    { id: uid(), schoolId, name: "Adebola Johnson", email: "adebola.j@example.com", phone: "0803 000 1122", subject: "Admission enquiry for JSS 1", message: "Good day, please let me know the admission requirements and fees for JSS 1. Thank you.", createdAt: dateMs("2026-12-11") },
    { id: uid(), schoolId, name: "Michael Umeh", email: "m.umeh@example.com", phone: "0810 222 3344", subject: "School bus route", message: "Do your buses cover the Gbagada area? My son will be joining Primary 3.", createdAt: dateMs("2026-12-14") },
  ]);

  /* ---------- admissions applications ---------- */
  const appDefs: { level: LevelKey; first: string; last: string; gender: "male" | "female"; status: "submitted" | "screening" | "interview_scheduled" | "accepted" | "rejected" | "waitlisted"; parent: string; parentEmail: string; parentPhone: string; examDate?: string; interviewDate?: string; score?: number }[] = [
    { level: "primary", first: "Oreoluwa", last: "Fadeyi", gender: "female", status: "accepted", parent: "Bisi Fadeyi", parentEmail: "bisi.fadeyi@example.com", parentPhone: "0803 444 5566", examDate: "2026-12-19", interviewDate: "2026-12-12", score: 86 },
    { level: "jss", first: "Kelechi", last: "Umeh", gender: "male", status: "interview_scheduled", parent: "Michael Umeh", parentEmail: "m.umeh@example.com", parentPhone: "0810 222 3344", examDate: "2026-12-29", interviewDate: "2027-01-05" },
    { level: "sss", first: "Precious", last: "John", gender: "female", status: "waitlisted", parent: "Grace John", parentEmail: "grace.john@example.com", parentPhone: "0706 123 9876", examDate: "2026-12-21", score: 63 },
    { level: "kg", first: "Zion", last: "Oluwole", gender: "male", status: "submitted", parent: "Tayo Oluwole", parentEmail: "tayo.oluwole@example.com", parentPhone: "0809 555 6677" },
    { level: "nursery", first: "Haley", last: "Akpan", gender: "female", status: "screening", parent: "Idongesit Akpan", parentEmail: "idong.akpan@example.com", parentPhone: "0705 333 8899" },
    { level: "primary", first: "Daniel", last: "Ogunbanjo", gender: "male", status: "rejected", parent: "Wale Ogunbanjo", parentEmail: "wale.ogunbanjo@example.com", parentPhone: "0812 777 6655", score: 28 },
  ];
  const applicationRows: Record<string, unknown>[] = [];
  const applicationEventRows: Record<string, unknown>[] = [];
  appDefs.forEach((a, i) => {
    const id = uid();
    const reference = `SA-APP-2026-${String(i + 1).padStart(4, "0")}`;
    applicationRows.push({ id, schoolId, reference, level: a.level, firstName: a.first, lastName: a.last, otherNames: "", gender: a.gender, dateOfBirth: "2018-05-10", parentName: a.parent, parentEmail: a.parentEmail, parentPhone: a.parentPhone, previousSchool: "Little Angels School", address: "Lagos", medicalNotes: "", documentsJson: [], status: a.status, entranceScore: a.score ?? null, examDate: a.examDate ?? null, interviewDate: a.interviewDate ?? null, decisionNotes: "", createdAt: dateMs(`2026-12-0${i + 3}`), updatedAt: dateMs("2026-12-15") });
    applicationEventRows.push({ id: uid(), schoolId, applicationId: id, status: "submitted", note: "Application received", createdAt: dateMs(`2026-12-0${i + 3}`) });
    if (a.status !== "submitted") applicationEventRows.push({ id: uid(), schoolId, applicationId: id, status: a.status, note: `Status updated to ${a.status.replace("_", " ")}`, createdAt: dateMs("2026-12-15") });
  });
  await db.insert(s.applications).values(applicationRows as any);
  await db.insert(s.applicationEvents).values(applicationEventRows as any);

  /* ---------- operations ---------- */
  const bookDefs: [string, string, string, string, number][] = [
    ["Things Fall Apart", "Chinua Achebe", "978-0385474542", "Literature", 12],
    ["Purple Hibiscus", "Chimamanda Ngozi Adichie", "978-1616953871", "Literature", 10],
    ["New General Mathematics for JSS 2", "M. F. Macrae", "978-978030707", "Mathematics", 25],
    ["Basic Science for Primary 4", "B. O. Adeyemi", "978-978548123", "Science", 20],
    ["Oxford Advanced Learner's Dictionary", "A. S. Hornby", "978-0194798488", "Reference", 6],
    ["The Gods Are Not To Blame", "Ola Rotimi", "978-0199110872", "Literature", 8],
    ["Essential Economics for SSS", "R. A. I. Anyanwuocha", "978-978030221", "Economics", 15],
    ["Computer Studies for Junior Secondary", "A. O. Ojo", "978-978512340", "ICT", 18],
  ];
  const bookIds = bookDefs.map(() => uid());
  await db.insert(s.libraryBooks).values(bookDefs.map((b, i) => ({ id: bookIds[i], schoolId, title: b[0], author: b[1], isbn: b[2], category: b[3], copiesTotal: b[4], copiesAvailable: b[4] - (i < 3 ? 1 : 0) })));
  await db.insert(s.libraryLoans).values([
    { id: uid(), schoolId, bookId: bookIds[0], studentId: students[4].id, borrowedAt: dateMs("2026-12-08"), dueAt: "2026-12-22", status: "borrowed" },
    { id: uid(), schoolId, bookId: bookIds[1], studentId: students[8].id, borrowedAt: dateMs("2026-12-10"), dueAt: "2026-12-24", status: "borrowed" },
    { id: uid(), schoolId, bookId: bookIds[2], studentId: students[5].id, borrowedAt: dateMs("2026-12-02"), dueAt: "2026-12-16", status: "borrowed" },
  ]);

  await db.insert(s.inventoryItems).values([
    { id: uid(), schoolId, name: "Desktop computers", category: "ICT", quantity: 40, unitCost: 285000, location: "ICT Lab", condition: "good" },
    { id: uid(), schoolId, name: "Plastic chairs", category: "Furniture", quantity: 320, unitCost: 8500, location: "Classrooms", condition: "good" },
    { id: uid(), schoolId, name: "Student desks", category: "Furniture", quantity: 160, unitCost: 22000, location: "Classrooms", condition: "good" },
    { id: uid(), schoolId, name: "Microscopes", category: "Laboratory", quantity: 12, unitCost: 95000, location: "Science Lab", condition: "good" },
    { id: uid(), schoolId, name: "Footballs", category: "Sports", quantity: 18, unitCost: 12000, location: "Sports Store", condition: "fair" },
    { id: uid(), schoolId, name: "Generator (100 KVA)", category: "Power", quantity: 1, unitCost: 12500000, location: "Power House", condition: "good" },
  ]);

  const routeIds = [uid(), uid()];
  await db.insert(s.transportRoutes).values([
    { id: routeIds[0], schoolId, name: "Ikeja → Agege Route", vehicle: "Bus 1 (Toyota Coaster)", driverName: "Mr. Rasheed Ojo", driverPhone: "0803 555 1001", capacity: 24, stopsJson: ["Ikeja Along", "Oba Akran", "Agege Pen Cinema", "Dopemu"], fee: 35000, isActive: true },
    { id: routeIds[1], schoolId, name: "Surulere → Yaba Route", vehicle: "Bus 2 (Ford Transit)", driverName: "Mr. Emeka Duru", driverPhone: "0807 555 2002", capacity: 15, stopsJson: ["Ojuelegba", "Yaba", "Alagomeji", "Iponri"], fee: 30000, isActive: true },
  ]);
  await db.insert(s.transportAssignments).values([
    { id: uid(), schoolId, studentId: students[1].id, routeId: routeIds[0], pickupPoint: "Ikeja Along" },
    { id: uid(), schoolId, studentId: students[12].id, routeId: routeIds[0], pickupPoint: "Oba Akran" },
    { id: uid(), schoolId, studentId: students[8].id, routeId: routeIds[1], pickupPoint: "Yaba" },
  ]);

  const hostelIds = [uid(), uid()];
  await db.insert(s.hostels).values([
    { id: hostelIds[0], schoolId, name: "Kings House (Boys)", gender: "male", capacity: 30 },
    { id: hostelIds[1], schoolId, name: "Queens House (Girls)", gender: "female", capacity: 30 },
  ]);
  await db.insert(s.hostelAllocations).values([
    { id: uid(), schoolId, hostelId: hostelIds[0], studentId: students[20].id, room: "B1", bed: "1" },
    { id: uid(), schoolId, hostelId: hostelIds[1], studentId: students[24].id, room: "G2", bed: "3" },
  ]);

  await db.insert(s.clinicVisits).values([
    { id: uid(), schoolId, studentId: students[3].id, visitDate: "2026-12-09", complaint: "Headache", diagnosis: "Mild dehydration", treatment: "Oral rehydration salts, rested in sick bay", temperature: "37.8", attendedBy: "Nurse Favour Okon", followUp: "None" },
    { id: uid(), schoolId, studentId: students[6].id, visitDate: "2026-12-11", complaint: "Sprained ankle during sports", diagnosis: "Grade 1 ankle sprain", treatment: "RICE protocol, bandage applied", temperature: "36.9", attendedBy: "Nurse Favour Okon", followUp: "Review in 3 days" },
    { id: uid(), schoolId, studentId: students[15].id, visitDate: "2026-12-15", complaint: "Stomach upset", diagnosis: "Indigestion", treatment: "Antacid, light meal advised", temperature: "37.1", attendedBy: "Nurse Favour Okon", followUp: "Notify parent if persists" },
  ]);

  await db.insert(s.disciplineRecords).values([
    { id: uid(), schoolId, studentId: students[13].id, incidentDate: "2026-11-18", category: "Punctuality", description: "Arrived late to school three times in one week.", actionTaken: "Verbal warning and parent notified.", severity: "low", reportedBy: "Mrs Rebecca Onuoha" },
    { id: uid(), schoolId, studentId: students[21].id, incidentDate: "2026-12-02", category: "Conduct", description: "Using a mobile phone during lesson hours.", actionTaken: "Phone confiscated, returned to parent; detention on Saturday.", severity: "medium", reportedBy: "Mr Joseph Akande" },
  ]);

  /* ---------- messaging & notifications ---------- */
  const threadId = uid();
  const demoTeacherUserId = teachers[0].userId;
  await db.insert(s.messageThreads).values({ id: threadId, schoolId, subject: "Tobi's Mathematics progress", studentId: demoStudent.id, createdBy: guardian1UserId, participantIdsJson: [guardian1UserId, demoTeacherUserId], lastMessageAt: dateMs("2026-12-14") });
  await db.insert(s.messages).values([
    { id: uid(), schoolId, threadId, senderUserId: guardian1UserId, body: "Good afternoon Mrs Adeola. I noticed Tobi scored 17 in Mathematics this term. What can we do at home to support him better?", readAt: dateMs("2026-12-14"), createdAt: dateMs("2026-12-14") },
    { id: uid(), schoolId, threadId, senderUserId: demoTeacherUserId, body: "Good afternoon Mr Adeyemi. Tobi is doing well overall; his challenge is mainly with word problems. I have shared practice sheets on the portal and I will check in with him twice a week. Please encourage him to practise 15 minutes daily.", createdAt: dateMs("2026-12-14") },
  ]);

  await db.insert(s.notifications).values([
    { id: uid(), schoolId, userId: guardian1UserId, title: "First Term report card published", body: "Tobi Adeyemi's First Term 2026/2027 report card is now available.", type: "result", link: "/s/demo/parent/results", createdAt: dateMs("2026-12-16") },
    { id: uid(), schoolId, userId: guardian1UserId, title: "Fee reminder: outstanding balance", body: "A balance remains on Simi Adeyemi's First Term invoice.", type: "fee", link: "/s/demo/parent/fees", createdAt: dateMs("2026-12-10") },
    { id: uid(), schoolId, userId: guardian1UserId, title: "New message from Mrs Grace Adeola", body: "Tobi's Mathematics progress", type: "message", link: "/s/demo/parent/messages", readAt: dateMs("2026-12-14"), createdAt: dateMs("2026-12-14") },
    { id: uid(), schoolId, userId: demoTeacherUserId, title: "Score sheets due Monday", body: "Please submit your First Term score sheets for approval.", type: "info", link: "/s/demo/teacher/results", createdAt: dateMs("2026-12-05") },
    { id: uid(), schoolId, userId: demoTeacherUserId, title: "New parent message", body: "Olumide Adeyemi asked about Tobi's Mathematics progress.", type: "message", link: "/s/demo/teacher/messages", createdAt: dateMs("2026-12-14") },
    { id: uid(), schoolId, userId: adminUserId, title: "18 invoices are still unpaid", body: "First Term fees: follow up on outstanding invoices before resumption.", type: "fee", link: "/s/demo/admin/fees", createdAt: dateMs("2026-12-15") },
    { id: uid(), schoolId, userId: studentUserId, title: "Results published", body: "Your First Term 2026/2027 results are ready.", type: "result", link: "/s/demo/student/results", createdAt: dateMs("2026-12-16") },
  ]);

  /* ---------- result pins usage (for scratch-card demo) ---------- */
  // Leave pins unused so admins/parents can try the result checker.

  await db.insert(s.demoResetLog).values({ id: uid(), note: "Seeded demo school" });

  const counts: Record<string, number> = {
    levels: allLevels.length,
    classes: classRows.length,
    arms: armRows.length,
    subjects: subjectRows.length,
    staff: teachers.length + STAFF_ADMIN.length,
    students: students.length,
    guardians: guardianRows.length,
    assessments: assessmentRows.length,
    resultRemarks: remarkRows.length,
    attendance: attendanceRows.length,
    invoices: invoiceRows.length,
    payments: paymentRows.length,
  };
  // reference to avoid unused warnings
  void superAdminId;
  void demoSecondChild;
  return { schoolId, slug: "demo", counts };
}

export async function seedPlatform(db: AppDb) {
  await ensurePlans(db);
  const pw = await hashPassword(DEMO_CREDENTIALS.superAdmin.password);
  const existing = (await db.select().from(s.users).where(eq(s.users.email, DEMO_CREDENTIALS.superAdmin.email)).limit(1))[0];
  if (!existing) {
    await db.insert(s.users).values({ id: uid(), email: DEMO_CREDENTIALS.superAdmin.email, name: "Schoolsverse Super Admin", passwordHash: pw, isSuperAdmin: true, emailVerifiedAt: new Date() });
  } else {
    await db.update(s.users).set({ passwordHash: pw, isSuperAdmin: true, emailVerifiedAt: existing.emailVerifiedAt ?? new Date(), lockedUntil: null, failedLoginCount: 0 }).where(eq(s.users.id, existing.id));
  }
  return { email: DEMO_CREDENTIALS.superAdmin.email, password: DEMO_CREDENTIALS.superAdmin.password };
}

export { PLAN_ROWS };

