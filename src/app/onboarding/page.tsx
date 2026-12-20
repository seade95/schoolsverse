import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { and, eq, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { academicSessions, arms, classes, schoolLevels, schools, staff, subjects, terms } from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { OnboardingWizard } from "@/components/onboarding/wizard";
import { normalizeWeights } from "@/lib/grading";

export const metadata: Metadata = { title: "Set up your school" };
export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const db = await getDb();
  const school = (await db.select().from(schools).where(and(eq(schools.ownerUserId, session.userId), isNull(schools.deletedAt))).limit(1))[0];
  if (!school) redirect("/platform");

  const [levels, classCount, armCount, subjectCount, staffCount, currentSession] = await Promise.all([
    db.select({ level: schoolLevels.level }).from(schoolLevels).where(eq(schoolLevels.schoolId, school.id)),
    db.select({ n: sql<number>`count(*)` }).from(classes).where(eq(classes.schoolId, school.id)),
    db.select({ n: sql<number>`count(*)` }).from(arms).where(eq(arms.schoolId, school.id)),
    db.select({ n: sql<number>`count(*)` }).from(subjects).where(eq(subjects.schoolId, school.id)),
    db.select({ n: sql<number>`count(*)` }).from(staff).where(eq(staff.schoolId, school.id)),
    db.select().from(academicSessions).where(eq(academicSessions.schoolId, school.id)).orderBy(academicSessions.createdAt).limit(1),
  ]);

  let sessionInfo: { name: string; terms: { name: string; startDate: string; endDate: string }[] } | null = null;
  if (currentSession[0]) {
    const t = await db.select().from(terms).where(eq(terms.sessionId, currentSession[0].id)).orderBy(terms.sequence);
    sessionInfo = { name: currentSession[0].name, terms: t.map((x) => ({ name: x.name, startDate: x.startDate, endDate: x.endDate })) };
  }

  const data = (school.onboardingDataJson ?? {}) as { tagline?: string };
  const domain = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "schoolsverse.app";

  return (
    <div>
      <div className="mb-8">
        <p className="text-xs font-bold uppercase tracking-wider text-[hsl(var(--brand))]">Welcome, {session.user.name.split(" ")[0]} 👋</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Let&rsquo;s set up {school.name}</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Eight quick steps to your branded website, portals and academic structure. Most schools finish in under 10 minutes.
        </p>
      </div>
      <OnboardingWizard
        school={{
          id: school.id,
          name: school.name,
          slug: school.slug,
          motto: school.motto,
          address: school.address,
          city: school.city,
          state: school.state,
          phone: school.phone,
          email: school.email,
          primaryColor: school.primaryColor,
          secondaryColor: school.secondaryColor,
          accentColor: school.accentColor,
          calendarType: school.calendarType,
          admissionPattern: school.admissionPattern,
          weights: normalizeWeights(school.weightsJson),
          onboardingStep: school.onboardingStep,
        }}
        levels={levels.map((l) => l.level)}
        tagline={data.tagline ?? ""}
        domain={domain}
        isTemp={/^school-[a-z0-9]+$/.test(school.slug)}
        counts={{ classes: Number(classCount[0]?.n ?? 0), arms: Number(armCount[0]?.n ?? 0), subjects: Number(subjectCount[0]?.n ?? 0) }}
        currentSession={sessionInfo}
        staffCount={Number(staffCount[0]?.n ?? 0)}
      />
    </div>
  );
}
