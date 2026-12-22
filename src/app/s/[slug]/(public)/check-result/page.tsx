import type { Metadata } from "next";
import { Info } from "lucide-react";
import { requireTenant } from "@/lib/tenant";
import { PageHero } from "@/components/tenant/page-hero";
import { ResultChecker } from "@/components/tenant/result-checker";

export const metadata: Metadata = { title: "Check result" };
export const dynamic = "force-dynamic";

export default async function CheckResultPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requireTenant(slug);
  const base = `/s/${slug}`;
  return (
    <main id="main">
      <PageHero
        base={base}
        schoolName={ctx.school.name}
        crumb="Check result"
        eyebrow="Result checker"
        title="Check your child's term result"
        subtitle="Enter your admission number and the serial number and PIN on your result checker card to view and print the published terminal report sheet."
      />
      <section className="py-12">
        <div className="sv-container max-w-5xl">
          <ResultChecker slug={slug} />
          <div className="no-print mt-8 flex items-start gap-2.5 rounded-2xl border bg-milk-deep/50 p-4 text-sm text-muted-foreground">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              Result checker cards are sold at the school bursary at the end of each term. Parents can also view all published results free of charge in the{" "}
              <a href={`${base}/login?portal=parent`} className="font-semibold text-[rgb(var(--brand))] hover:underline">
                parent portal
              </a>
              .
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
