import { and, asc, desc, eq } from "drizzle-orm";
import { CheckCircle2, Clock, MonitorCheck } from "lucide-react";
import { getDb } from "@/db";
import { currentStudent } from "@/lib/portal-data";
import { PageHeader } from "@/components/ui/misc";

export const dynamic = "force-dynamic";

export default async function StudentCbtPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, "student");
  const db = await getDb();
  const schoolId = ctx.school.id;
  const student = await currentStudent(ctx);

  if (!student) {
    return (
      <div className="space-y-6">
        <PageHeader title="CBT exams" />
        <div className="px-5 py-10 text-center text-sm text-muted-foreground">
          Your student profile is not linked yet. Contact the school office.
        </div>
      </div>
    );
  }

  const exams = student.armId
    ? await db
        .select({ e: s.exams, subjectName: s.subjects.name, subjectCode: s.subjects.code })
        .from(s.exams)
        .innerJoin(s.subjects, eq(s.subjects.id, s.exams.subjectId))
        .where(and(
          eq(s.exams.schoolId, schoolId),
          eq(s.exams.armId, student.armId),
          eq(s.exams.status, "published")
        ))
        .orderBy(desc(s.exams.createdAt))
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="CBT & quizzes"
        description={exams.length > 0 ? `${exams.length} exam${exams.length === 1 ? "" : "s"}` : `No computer-based tests are open for your class right now.`}
      />

      {exams.length === 0 ? (
        <div className="px-5 py-10 text-center text-sm text-muted-foreground">
          No computer-based tests are open for your class right now. Check back soon.
        </div>
      ) : (
        <>{exams.map(({ e, subjectName, subjectCode }) => (
          <div key={e.id} className="panel border rounded-xl p-6 mb-4">
            <h2 className="text-lg font-bold text-foreground mb-3">{e.title}</h2>
            <p className="text-muted-foreground">
              {subjectName} ({subjectCode}) · {e.durationMinutes} minutes
            </p>
            <p className="text-muted-foreground">Questions: To be added by teacher.</p>
          </div>
        ))}</>
      )}
    </div>
  );
}