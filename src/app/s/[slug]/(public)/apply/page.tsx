import type { Metadata } from "next";
import Link from "next/link";
import { Info, Search } from "lucide-react";
import { requireTenant } from "@/lib/tenant";
import { PageHero } from "@/components/tenant/page-hero";
import { ApplyForm } from "@/components/tenant/apply-form";

export const metadata: Metadata = { title: "Apply for admission" };
export const dynamic = "force-dynamic";

export default async function ApplyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requireTenant(slug);
  const base = `/s/${slug}`;
  const isOpen = ctx.school.status === "active" && ctx.levels.length > 0;
  return (
    <main id="main">
      <PageHero base={base} schoolName={ctx.school.name} crumb="Apply" eyebrow="Online application" title="Apply for admission" subtitle="Fill in the form below to apply to our school. It takes about 5 minutes and you can track your application status online." />
      <section className="py-12">
        <div className="sv-container grid items-start gap-10 lg:grid-cols-[1.3fr_0.7fr]">
          <div className="rounded-[2rem] border bg-card p-6 shadow-soft sm:p-8">
            {isOpen ? (
              <ApplyForm slug={slug} levels={ctx.levels} base={base} />
            ) : (
              <div role="alert" className="flex items-start gap-3 rounded-2xl border border-warning/30 bg-warning/10 p-5 text-sm text-warning">
                <Info className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <p className="font-bold">Online applications are not open right now.</p>
                  <p className="mt-1">Please contact the school office for assistance with admissions.</p>
                  <Link href={`${base}/contact`} className="mt-2 inline-flex font-semibold underline underline-offset-4">
                    Contact {ctx.school.name}
                  </Link>
                </div>
              </div>
            )}
          </div>

          <aside className="space-y-5 lg:sticky lg:top-28">
            <div className="rounded-3xl border bg-card p-6 shadow-soft">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-[rgb(var(--brand))]">Need help?</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                If you have any difficulty completing this form, call the school office
                {ctx.school.phone ? (
                  <>
                    {" "}
                    on{" "}
                    <a href={`tel:${ctx.school.phone.replace(/\s+/g, "")}`} className="font-semibold text-foreground hover:underline">
                      {ctx.school.phone}
                    </a>
                  </>
                ) : null}
                .
              </p>
              <Link href={`${base}/apply/status`} className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-[rgb(var(--brand))] hover:underline">
                <Search className="h-4 w-4" /> Already applied? Track your status
              </Link>
            </div>
            <div className="rounded-3xl border bg-milk-deep/50 p-6 text-sm text-muted-foreground">
              <h3 className="font-extrabold text-foreground">What happens next?</h3>
              <ol className="mt-3 list-decimal space-y-2 pl-4">
                <li>You&rsquo;ll get a reference number and a confirmation email.</li>
                <li>The admissions team reviews the application.</li>
                <li>Your child is invited for an entrance assessment or interview.</li>
                <li>You track the decision online and complete registration.</li>
              </ol>
            </div>
          </aside>
        </div>
      </section>
    </main>
  );
}
