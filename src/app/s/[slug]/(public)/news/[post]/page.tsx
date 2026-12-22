import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq, ne } from "drizzle-orm";
import { ArrowLeft, ArrowRight, CalendarDays, Share2 } from "lucide-react";
import { requireTenant } from "@/lib/tenant";
import { getDb } from "@/db";
import { newsPosts } from "@/db/schema";
import { formatDate } from "@/lib/utils";
import { Img } from "@/components/img";

type Props = { params: Promise<{ slug: string; post: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, post } = await params;
  const ctx = await requireTenant(slug);
  const db = await getDb();
  const row = (await db.select().from(newsPosts).where(and(eq(newsPosts.schoolId, ctx.school.id), eq(newsPosts.slug, post), eq(newsPosts.status, "published"))).limit(1))[0];
  if (!row) return { title: "Story not found" };
  return {
    title: row.seoTitle || row.title,
    description: row.seoDescription || row.excerpt,
    openGraph: { title: row.seoTitle || row.title, description: row.seoDescription || row.excerpt, type: "article", images: row.coverImage ? [{ url: row.coverImage }] : undefined, publishedTime: (row.publishedAt ?? row.createdAt).toISOString() },
  };
}

export default async function NewsPostPage({ params }: Props) {
  const { slug, post } = await params;
  const ctx = await requireTenant(slug);
  const db = await getDb();
  const base = `/s/${slug}`;
  const row = (await db.select().from(newsPosts).where(and(eq(newsPosts.schoolId, ctx.school.id), eq(newsPosts.slug, post), eq(newsPosts.status, "published"))).limit(1))[0];
  if (!row) notFound();
  const related = await db
    .select()
    .from(newsPosts)
    .where(and(eq(newsPosts.schoolId, ctx.school.id), eq(newsPosts.status, "published"), ne(newsPosts.id, row.id)))
    .orderBy(desc(newsPosts.publishedAt))
    .limit(3);
  const paras = row.body.split(/\n\n+/).filter((p) => p.trim());
  const cover = row.coverImage || "/images/news-reading.jpg";

  return (
    <main id="main">
      <article className="pb-8">
        <div className="relative">
          <Img src={cover} smSrc={cover.replace(".jpg", "-sm.jpg")} alt={row.title} width={1600} height={760} sizes="100vw" priority wrapperClassName="max-h-[440px] w-full" />
          <div className="absolute inset-0 bg-gradient-to-t from-green-900/85 via-green-900/35 to-green-900/10" aria-hidden />
          <div className="sv-container absolute inset-x-0 bottom-0 pb-8 text-white sm:pb-12">
            <nav aria-label="Breadcrumb" className="text-xs font-semibold text-white/75">
              <Link href={base} className="hover:text-white">
                {ctx.school.name}
              </Link>{" "}
              /{" "}
              <Link href={`${base}/news`} className="hover:text-white">
                News
              </Link>
            </nav>
            <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-bold backdrop-blur">
              <CalendarDays className="h-3.5 w-3.5" /> {formatDate(row.publishedAt ?? row.createdAt)}
            </p>
            <h1 className="mt-3 max-w-3xl text-balance text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-5xl">{row.title}</h1>
          </div>
        </div>

        <div className="sv-container mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0">
            <p className="text-pretty text-lg font-medium leading-relaxed text-foreground/85">{row.excerpt}</p>
            <div className="sv-prose mt-6 max-w-none">
              {paras.map((p, i) => (
                <p key={i} className="text-[15px] leading-relaxed">
                  {p}
                </p>
              ))}
            </div>
            <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t pt-6">
              <Link href={`${base}/news`} className="inline-flex items-center gap-1.5 text-sm font-bold text-[rgb(var(--brand))] hover:underline">
                <ArrowLeft className="h-4 w-4" /> All news stories
              </Link>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`${row.title} — ${(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "")}/s/${slug}/news/${row.slug}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-semibold hover:bg-lightgreen-50"
              >
                <Share2 className="h-4 w-4" /> Share on WhatsApp
              </a>
            </div>
          </div>

          <aside className="space-y-6">
            <div className="rounded-3xl border bg-card p-5 shadow-soft">
              <p className="text-xs font-bold uppercase tracking-wider text-[rgb(var(--brand))]">More from {ctx.school.name}</p>
              <div className="mt-4 space-y-4">
                {related.length ? (
                  related.map((r) => (
                    <Link key={r.id} href={`${base}/news/${r.slug}`} className="group flex gap-3">
                      <Img src={r.coverImage || "/images/news-reading.jpg"} smSrc={(r.coverImage || "/images/news-reading.jpg").replace(".jpg", "-sm.jpg")} alt={r.title} width={160} height={120} sizes="80px" wrapperClassName="h-16 w-20 shrink-0 rounded-xl" className="transition-transform group-hover:scale-105" />
                      <span className="min-w-0">
                        <span className="line-clamp-2 text-sm font-bold leading-snug group-hover:text-[rgb(var(--brand))]">{r.title}</span>
                        <span className="mt-1 block text-[11px] text-muted-foreground">{formatDate(r.publishedAt ?? r.createdAt)}</span>
                      </span>
                    </Link>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">More stories coming soon.</p>
                )}
              </div>
            </div>
            <div className="rounded-3xl bg-[linear-gradient(150deg,rgb(var(--brand)),rgb(var(--brand-500)))] p-6 text-[rgb(var(--brand-foreground))] shadow-glow">
              <p className="text-lg font-extrabold tracking-tight">Ready to join our community?</p>
              <p className="mt-1 text-sm opacity-85">Admissions are open for the new session.</p>
              <Link href={`${base}/apply`} className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-xl bg-white px-4 text-sm font-bold text-ink">
                Apply online <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </aside>
        </div>
      </article>
    </main>
  );
}
