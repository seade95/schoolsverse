import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { Award, Lock } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { currentParentChildren } from "@/lib/portal-data";
import { loadReportCard } from "@/lib/results";
import { ReportCardView } from "@/components/results/report-card";
import { PrintButton } from "@/components/portal/print-button";
import { PageHeader } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/portal/ui";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function ParentResultsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ child?: string; term?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await requirePortal(slug, "parent");
  const db = await getDb();
  const schoolId = ctx.school.id;
  const children = await currentParentChildren(ctx);
  const childRow = children.find((c) => c.student.id === sp.child) ?? children[0] ?? null;
  const student = childRow?.student ?? null;
  const base = `/s/${slug}/parent/results`;

  const published = student
    ? await db
        .select({ r: s.resultRemarks, termName: s.terms.name, sessionName: s.academicSessions.name, termId: s.terms.id })
        .from(s.resultRemarks)
        .innerJoin(s.terms, eq(s.terms.id, s.resultRemarks.termId))
        .innerJoin(s.academicSessions, eq(s.academicSessions.id, s.terms.sessionId))
        .where(and(eq(s.resultRemarks.schoolId, schoolId), eq(s.resultRemarks.studentId, student.id), eq(s.resultRemarks.status, "published")))
        .orderBy(desc(s.terms.startDate))
    : [];
  const selected = published.find((p) => p.termId === sp.term) ?? published[0] ?? null;
  const report = student && selected ? await loadReportCard(db, schoolId, student.id, selected.termId) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Report cards"
        description={student ? `${student.firstName} ${student.lastName} · ${published.length} published result${published.length === 1 ? "" : "s"}` : "Published results for your children"}
        actions={student && selected ? (
          <>
            <PrintButton />
            <Button asChild variant="brand" size="sm">
              <a href={`/api/reports/${student.id}/pdf?termId=${selected.termId}`} target="_blank" rel="noreferrer">Download PDF</a>
            </Button>
          </>
        ) : null}
      />

      {children.length === 0 ? (
        <Panel><p className="px-5 py-10 text-center text-sm text-muted-foreground">No children are linked to your account yet. Please contact the school office.</p></Panel>
      ) : (
        <>
          {children.length > 1 ? (
            <div className="flex flex-wrap gap-2">
              {children.map(({ student: ch }) => (
                <Link
                  key={ch.id}
                  href={`${base}?child=${ch.id}`}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
                    student?.id === ch.id ? "bg-[rgb(var(--brand))] text-[rgb(var(--brand-foreground))]" : "hover:bg-lightgreen-50",
                  )}
                >
                  {ch.firstName} {ch.lastName}
                </Link>
              ))}
            </div>
          ) : null}

          {!student ? null : published.length === 0 ? (
            <Panel>
              <div className="flex flex-col items-center gap-2 px-5 py-14 text-center">
                <Lock className="h-8 w-8 text-muted-foreground" />
                <p className="text-base font-bold">No results published yet for {student.firstName}</p>
                <p className="max-w-md text-sm text-muted-foreground">When the school publishes a term&apos;s results, {student.firstName}&apos;s report card will appear here automatically.</p>
              </div>
            </Panel>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                {published.map((p) => (
                  <Link
                    key={p.termId}
                    href={`${base}?child=${student.id}&term=${p.termId}`}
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
        </>
      )}

      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Award className="h-3.5 w-3.5" /> Report cards are only visible after the principal publishes them. Contact your child&apos;s class teacher if you notice a discrepancy.
      </p>
    </div>
  );
}
