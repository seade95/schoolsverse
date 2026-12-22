import Link from "next/link";
import { and, asc, desc, eq, gte, inArray } from "drizzle-orm";
import { ArrowRight, BookOpen, CalendarDays, CreditCard, Megaphone, MessageSquare, Users } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { currentParentChildren } from "@/lib/portal-data";
import { activeTerm } from "@/lib/school-queries";
import { PageHeader, StatCard } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Panel, Pill } from "@/components/portal/ui";
import { formatDateTime, formatMoney } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function ParentHome({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, "parent");
  const db = await getDb();
  const schoolId = ctx.school.id;
  const base = `/s/${slug}/parent`;
  const children = await currentParentChildren(ctx);
  const childIds = children.map((c) => c.student.id);
  const term = await activeTerm(db, schoolId);
  const now = new Date();

  const [armRows, invoices, events, announcements, threads] = await Promise.all([
    children.length
      ? db
          .select({ armId: s.arms.id, armName: s.arms.name, className: s.classes.name, formTeacherId: s.arms.formTeacherId })
          .from(s.arms)
          .innerJoin(s.classes, eq(s.classes.id, s.arms.classId))
          .where(and(eq(s.arms.schoolId, schoolId), inArray(s.arms.id, children.map((c) => c.student.armId).filter(Boolean) as string[])))
          .catch(() => [])
      : Promise.resolve([]),
    childIds.length
      ? db
          .select({ inv: s.invoices, firstName: s.students.firstName, lastName: s.students.lastName })
          .from(s.invoices)
          .innerJoin(s.students, eq(s.students.id, s.invoices.studentId))
          .where(and(eq(s.invoices.schoolId, schoolId), inArray(s.invoices.studentId, childIds)))
          .orderBy(asc(s.invoices.dueDate))
      : Promise.resolve([]),
    db
      .select()
      .from(s.events)
      .where(and(eq(s.events.schoolId, schoolId), gte(s.events.startsAt, now)))
      .orderBy(asc(s.events.startsAt))
      .limit(4),
    db
      .select()
      .from(s.announcements)
      .where(eq(s.announcements.schoolId, schoolId))
      .orderBy(desc(s.announcements.pinned), desc(s.announcements.publishedAt))
      .limit(3),
    ctx.user
      ? db.select().from(s.messageThreads).where(eq(s.messageThreads.schoolId, schoolId)).orderBy(desc(s.messageThreads.lastMessageAt)).limit(60)
      : Promise.resolve([]),
  ]);

  const armMap = new Map(armRows.map((a) => [a.armId, a]));
  const openInvoices = invoices.filter((x) => x.inv.status === "unpaid" || x.inv.status === "partial");
  const outstanding = openInvoices.reduce((sum, x) => sum + (x.inv.total - x.inv.amountPaid), 0);
  const paidTotal = invoices.filter((x) => x.inv.status === "paid").reduce((sum, x) => sum + x.inv.total, 0);
  const myThreads = ctx.user ? threads.filter((t) => (t.participantIdsJson ?? []).includes(ctx.user!.id)) : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${ctx.user?.name?.split(" ")[0] ?? "Parent"}`}
        description={`${children.length} child${children.length === 1 ? "" : "ren"} enrolled · ${term ? term.label : "No active term"}`}
        actions={
          <>
            <Button asChild variant="outline" size="sm"><Link href={`${base}/fees`}><CreditCard /> Pay fees</Link></Button>
            <Button asChild variant="brand" size="sm"><Link href={`${base}/results`}><BookOpen /> View results</Link></Button>
          </>
        }
      />

      {children.length === 0 ? (
        <Panel>
          <div className="px-5 py-12 text-center">
            <Users className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="mt-2 text-base font-bold">No children linked to your account yet</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">Ask the school office to link your children to your parent account. Once linked, their results, fees and timetable appear here.</p>
          </div>
        </Panel>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Children" value={children.length} icon={<Users className="h-4 w-4" />} hint={children.map((c) => c.student.firstName).join(", ")} />
            <StatCard label="Outstanding fees" value={formatMoney(outstanding, ctx.school.currency)} icon={<CreditCard className="h-4 w-4" />} hint={`${openInvoices.length} open invoice${openInvoices.length === 1 ? "" : "s"}`} />
            <StatCard label="Paid this year" value={formatMoney(paidTotal, ctx.school.currency)} icon={<CreditCard className="h-4 w-4" />} hint={`${invoices.length} invoice${invoices.length === 1 ? "" : "s"} on record`} />
            <StatCard label="Messages" value={myThreads.length} icon={<MessageSquare className="h-4 w-4" />} hint="Conversations with teachers & school" />
          </div>

          <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
            {children.map(({ student, isPrimary }) => {
              const arm = student.armId ? armMap.get(student.armId) : null;
              const childOpen = openInvoices.filter((x) => x.inv.studentId === student.id);
              const childBalance = childOpen.reduce((sum, x) => sum + (x.inv.total - x.inv.amountPaid), 0);
              return (
                <Panel key={student.id} title={`${student.firstName} ${student.lastName}`} description={`${student.admissionNumber} · ${arm ? `${arm.className} ${arm.armName}` : "No class arm"}`} actions={isPrimary ? <Pill tone="brand">Primary guardian</Pill> : null}>
                  <div className="space-y-3 p-5 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Status</span>
                      <Pill tone={student.status === "active" ? "green" : "slate"}>{student.status}</Pill>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Outstanding fees</span>
                      <span className={childBalance > 0 ? "font-bold text-danger" : "font-semibold"}>{formatMoney(childBalance, ctx.school.currency)}</span>
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Link href={`${base}/results?child=${student.id}`} className="rounded-full border px-2.5 py-1 text-[11px] font-semibold hover:bg-lightgreen-50">Results</Link>
                      <Link href={`${base}/fees?child=${student.id}`} className="rounded-full border px-2.5 py-1 text-[11px] font-semibold hover:bg-lightgreen-50">Fees</Link>
                      <Link href={`${base}/children`} className="rounded-full border px-2.5 py-1 text-[11px] font-semibold hover:bg-lightgreen-50">Profile</Link>
                    </div>
                  </div>
                </Panel>
              );
            })}
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <Panel title="Fees due" description="Open invoices across your children">
              {openInvoices.length === 0 ? (
                <p className="px-5 py-8 text-center text-sm text-muted-foreground">All fees are fully paid. Thank you!</p>
              ) : (
                <ul className="divide-y">
                  {openInvoices.slice(0, 5).map(({ inv, firstName, lastName }) => (
                    <li key={inv.id} className="flex items-center justify-between gap-3 px-5 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{firstName} {lastName} <span className="font-mono text-[11px] font-normal text-muted-foreground">· {inv.reference}</span></p>
                        <p className="text-xs text-muted-foreground">Due {inv.dueDate} · balance {formatMoney(inv.total - inv.amountPaid, ctx.school.currency)}</p>
                      </div>
                      <Button asChild variant="outline" size="sm"><Link href={`${base}/fees?child=${inv.studentId}`}>Pay</Link></Button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="border-t px-5 py-3">
                <Link href={`${base}/fees`} className="inline-flex items-center gap-1 text-xs font-bold text-[rgb(var(--brand))]">All invoices <ArrowRight className="h-3.5 w-3.5" /></Link>
              </div>
            </Panel>

            <Panel title="Upcoming events" description="School calendar">
              {events.length === 0 ? (
                <p className="px-5 py-8 text-center text-sm text-muted-foreground">No upcoming events.</p>
              ) : (
                <ul className="divide-y">
                  {events.map((e) => (
                    <li key={e.id} className="px-5 py-3">
                      <p className="text-sm font-semibold">{e.title}</p>
                      <p className="text-xs text-muted-foreground">{formatDateTime(e.startsAt)}{e.location ? ` · ${e.location}` : ""}</p>
                    </li>
                  ))}
                </ul>
              )}
              <div className="border-t px-5 py-3">
                <Link href={`${base}/events`} className="inline-flex items-center gap-1 text-xs font-bold text-[rgb(var(--brand))]"><CalendarDays className="h-3.5 w-3.5" /> Full calendar <ArrowRight className="h-3.5 w-3.5" /></Link>
              </div>
            </Panel>
          </div>

          <Panel title="Notices from the school" description="Latest announcements">
            {announcements.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-muted-foreground">No announcements yet.</p>
            ) : (
              <ul className="divide-y">
                {announcements.map((a) => (
                  <li key={a.id} className="px-5 py-3.5">
                    <p className="text-sm font-bold"><Megaphone className="mr-1 inline h-3.5 w-3.5 text-[rgb(var(--brand))]" /> {a.title}</p>
                    <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{a.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}
