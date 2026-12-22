import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { Award, Lock } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { currentStudent } from "@/lib/portal-data";
import { loadReportCard } from "@/lib/results";
import { ReportCardView } from "@/components/results/report-card";
import { PrintButton } from "@/components/portal/print-button";
import { PageHeader } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/portal/ui";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function StudentResultsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ term?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await requirePortal(slug, "student");
  const db = await getDb();
  const student = await currentStudent(ctx);

  if (!student) {
    return (
      <div className="space-y-6">
        <PageHeader title="My results" />
        <Panel><p className="px-5 py-10 text-center text-sm text-muted-foreground">Your student profile is not linked yet. Contact the school office.</p></Panel>
      </div>
    );
  }

  const published = await db
    .select({ r: s.resultRemarks, termName: s.terms.name, sessionName: s.academicSessions.name, termId: s.terms.id })
    .from(s.resultRemarks)
    .innerJoin(s.terms, eq(s.terms.id, s.resultRemarks.termId))
    .innerJoin(s.academicSessions, eq(s.academicSessions.id, s.terms.sessionId))
    .where(and(eq(s.resultRemarks.schoolId, ctx.school.id), eq(s.resultRemarks.studentId, student.id), eq(s.resultRemarks.status, "published")))
    .orderBy(desc(s.terms.startDate));

  const selected = published.find((p) => p.termId === sp.term) ?? published[0] ?? null;
  const report = selected ? await loadReportCard(db, ctx.school.id, student.id, selected.termId) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="My results & report cards"
        description={`${published.length} published report card${published.length === 1 ? "" : "s"} · ${student.admissionNumber}`}
        actions={selected ? (
          <>
            <PrintButton />
            <Button asChild variant="brand" size="sm">
              <a href={`/api/reports/${student.id}/pdf?termId=${selected.termId}`} target="_blank" rel="noreferrer">Download PDF</a>
            </Button>
          </>
        ) : null}
      />

      {published.length === 0 ? (
        <Panel>
          <div className="flex flex-col items-center gap-2 px-5 py-14 text-center">
            <Lock className="h-8 w-8 text-muted-foreground" />
            <p className="text-base font-bold">No results published yet</p>
            <p className="max-w-md text-sm text-muted-foreground">When your school publishes a term&apos;s results, your report card will appear here automatically. You can also check results with a scratch card from the school.</p>
          </div>
        </Panel>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {published.map((p) => (
              <Link
                key={p.termId}
                href={`/s/${slug}/student/results?term=${p.termId}`}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
                  selected?.termId === p.termId ? "bg-[rgb(var(--brand))] text-[rgb(var(--brand-foreground))]" : "hover:bg-lightgreen-50",
                )}
              >
                {p.sessionName} · {p.termName}
              </Link>
            ))}
          </div>

          {report ? (
            <ReportCardView report={report} />
          ) : (
            <Panel><p className="px-5 py-10 text-center text-sm text-muted-foreground">We could not load this report card. Please contact the school office.</p></Panel>
          )}
        </>
      )}

      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Award className="h-3.5 w-3.5" /> Report cards are only visible after the principal publishes them. Contact your class teacher if you notice a discrepancy.
      </p>
    </div>
  );
}
