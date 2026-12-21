import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarCheck, CheckCircle2, Clock, Mail, PartyPopper, Phone, XCircle } from "lucide-react";
import { requireTenant } from "@/lib/tenant";
import { findApplicationByReference } from "@/actions/public";
import { PageHero } from "@/components/tenant/page-hero";
import { StatusLookup } from "@/components/tenant/status-lookup";
import { levelLabel } from "@/lib/levels";
import { formatDate, formatDateTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Application status" };
export const dynamic = "force-dynamic";

const STATUS_META: Record<string, { label: string; tone: string; blurb: string }> = {
  submitted: { label: "Application received", tone: "bg-sky-500/10 text-sky-700 dark:text-sky-300", blurb: "We have received your application. Our admissions team will review it shortly." },
  screening: { label: "Under review", tone: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300", blurb: "The admissions team is reviewing your child's application and documents." },
  interview_scheduled: { label: "Assessment / interview scheduled", tone: "bg-amber-500/20 text-amber-700 dark:text-amber-300", blurb: "Your child has been invited for an entrance assessment or interview. See details below." },
  accepted: { label: "Accepted — offer of admission", tone: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300", blurb: "Congratulations! Your child has been offered provisional admission. Please contact the school office to complete registration." },
  rejected: { label: "Not successful this time", tone: "bg-rose-500/10 text-rose-700 dark:text-rose-300", blurb: "We are unable to offer a place for this session. You are welcome to contact the admissions office for guidance." },
  waitlisted: { label: "Waitlisted", tone: "bg-violet-500/10 text-violet-700 dark:text-violet-300", blurb: "Your child is on our waiting list. We will contact you as soon as a place becomes available." },
  enrolled: { label: "Enrolled", tone: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300", blurb: "Your child is now a pupil of our school. Welcome to the family!" },
};

const PROGRESS = ["submitted", "screening", "interview_scheduled", "accepted", "enrolled"];

export default async function ApplicationStatusPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ ref?: string; new?: string }> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await requireTenant(slug);
  const base = `/s/${slug}`;
  const ref = sp.ref?.trim().toUpperCase();
  const record = ref ? await findApplicationByReference(slug, ref) : null;
  const meta = record ? STATUS_META[record.app.status] ?? STATUS_META.submitted : null;
  const progressIndex = record ? PROGRESS.indexOf(record.app.status) : -1;

  return (
    <main id="main">
      <PageHero base={base} schoolName={ctx.school.name} crumb="Application status" eyebrow="Track your application" title="Admissions status tracker" subtitle="Enter the reference number you received after applying to see the latest update on your child's application." />
      <section className="py-12">
        <div className="sv-container max-w-4xl">
          <div className="rounded-3xl border bg-card p-6 shadow-soft sm:p-8">
            <StatusLookup base={base} initialRef={ref ?? ""} />
          </div>

          {ref && !record ? (
            <div role="alert" className="mt-6 rounded-3xl border border-destructive/30 bg-destructive/5 p-6 text-sm text-destructive">
              <p className="font-bold">We couldn&rsquo;t find an application with reference {ref}.</p>
              <p className="mt-1 text-destructive/80">Check the reference number from your confirmation email and try again, or contact the school office.</p>
            </div>
          ) : null}

          {record && meta ? (
            <div className="mt-8 overflow-hidden rounded-[2rem] border bg-card shadow-lift">
              {sp.new ? (
                <div className="flex items-center gap-2 bg-success/10 px-6 py-3.5 text-sm font-semibold text-success">
                  <PartyPopper className="h-4 w-4" /> Application submitted successfully. Save your reference number — we also emailed it to {record.app.parentEmail}.
                </div>
              ) : null}
              <div className="border-b bg-muted/30 p-6 sm:p-8">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Application reference</p>
                    <p className="mt-1 font-mono text-2xl font-extrabold tracking-tight">{record.app.reference}</p>
                    <h2 className="mt-4 text-xl font-extrabold tracking-tight">
                      {record.app.firstName} {record.app.lastName} {record.app.otherNames}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      Applying for {levelLabel(record.app.level)} · Submitted {formatDate(record.app.createdAt)}
                    </p>
                  </div>
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-bold ${meta.tone}`}>{meta.label}</span>
                </div>
                <p className="mt-5 text-sm leading-relaxed text-muted-foreground">{meta.blurb}</p>
              </div>

              {progressIndex >= 0 ? (
                <div className="border-b p-6 sm:p-8">
                  <ol className="grid gap-4 sm:grid-cols-5">
                    {PROGRESS.map((s, i) => {
                      const done = i <= progressIndex;
                      const isCurrent = i === progressIndex;
                      return (
                        <li key={s} className="flex items-center gap-3 sm:flex-col sm:items-start sm:gap-2">
                          <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${done ? "bg-[hsl(var(--brand))] text-[hsl(var(--brand-foreground))]" : "bg-muted text-muted-foreground"}`}>
                            {done ? <CheckCircle2 className="h-4 w-4" /> : i + 1}
                          </span>
                          <span className={`text-xs font-bold ${isCurrent ? "text-[hsl(var(--brand))]" : done ? "text-foreground" : "text-muted-foreground"}`}>{STATUS_META[s].label.split(" — ")[0]}</span>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              ) : null}

              {record.app.status === "interview_scheduled" || record.app.examDate || record.app.interviewDate ? (
                <div className="grid gap-4 border-b p-6 sm:grid-cols-2 sm:p-8">
                  {record.app.examDate ? (
                    <div className="rounded-2xl border bg-muted/30 p-4">
                      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        <CalendarCheck className="h-4 w-4" /> Entrance assessment
                      </p>
                      <p className="mt-1.5 text-lg font-extrabold">{formatDate(record.app.examDate)}</p>
                    </div>
                  ) : null}
                  {record.app.interviewDate ? (
                    <div className="rounded-2xl border bg-muted/30 p-4">
                      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        <CalendarCheck className="h-4 w-4" /> Interview date
                      </p>
                      <p className="mt-1.5 text-lg font-extrabold">{formatDate(record.app.interviewDate)}</p>
                    </div>
                  ) : null}
                  {record.app.entranceScore !== null && record.app.entranceScore !== undefined ? (
                    <div className="rounded-2xl border bg-muted/30 p-4">
                      <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Entrance score</p>
                      <p className="mt-1.5 text-lg font-extrabold">{record.app.entranceScore}%</p>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {record.app.decisionNotes ? (
                <div className="border-b p-6 text-sm sm:p-8">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Message from the admissions team</p>
                  <p className="mt-2 leading-relaxed">{record.app.decisionNotes}</p>
                </div>
              ) : null}

              {record.app.status === "accepted" || record.app.status === "enrolled" ? (
                <div className="flex flex-wrap items-center gap-3 border-b bg-success/10 p-6 sm:p-8">
                  <p className="flex-1 text-sm font-semibold">Next step: contact the school office to accept the place and complete registration.</p>
                  <Link href={`${base}/contact`} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[hsl(var(--brand))] px-4 text-sm font-bold text-[hsl(var(--brand-foreground))]">
                    Contact school <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              ) : null}

              <div className="p-6 sm:p-8">
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-muted-foreground">Application timeline</h3>
                <ol className="mt-4 space-y-4">
                  {record.timeline.map((ev) => (
                    <li key={ev.id} className="flex gap-3.5">
                      <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[hsl(var(--brand)/0.12)] text-[hsl(var(--brand))]">
                        {ev.status === "rejected" ? <XCircle className="h-4 w-4" /> : <Clock className="h-4 w-4" />}
                      </span>
                      <div>
                        <p className="text-sm font-bold">{STATUS_META[ev.status]?.label ?? ev.status.replace(/_/g, " ")}</p>
                        {ev.note ? <p className="text-sm text-muted-foreground">{ev.note}</p> : null}
                        <p className="mt-0.5 text-xs text-muted-foreground">{formatDateTime(ev.createdAt)}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t bg-muted/30 px-6 py-4 text-xs text-muted-foreground sm:px-8">
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5" /> {record.school.phone || "Contact the school office"}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5" /> {record.school.email}
                </span>
              </div>
            </div>
          ) : null}

          {!ref ? (
            <p className="mt-6 text-center text-sm text-muted-foreground">
              Haven&rsquo;t applied yet?{" "}
              <Link href={`${base}/apply`} className="font-bold text-[hsl(var(--brand))] hover:underline">
                Start your application
              </Link>
            </p>
          ) : null}
        </div>
      </section>
    </main>
  );
}
