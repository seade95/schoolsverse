import type { Metadata } from "next";
import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { ArrowRight, CalendarDays } from "lucide-react";
import { requireTenant } from "@/lib/tenant";
import { getDb } from "@/db";
import { newsPosts } from "@/db/schema";
import { formatDate } from "@/lib/utils";
import { Img } from "@/components/img";
import { PageHero } from "@/components/tenant/page-hero";

export const metadata: Metadata = { title: "News & stories" };
export const dynamic = "force-dynamic";

export default async function NewsListPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requireTenant(slug);
  const base = `/s/${slug}`;
  const db = await getDb();
  const posts = await db
    .select()
    .from(newsPosts)
    .where(and(eq(newsPosts.schoolId, ctx.school.id), eq(newsPosts.status, "published")))
    .orderBy(desc(newsPosts.publishedAt));

  const [featured, ...rest] = posts;
  return (
    <main id="main">
      <PageHero base={base} schoolName={ctx.school.name} crumb="News" eyebrow="Newsroom" title="News, stories & announcements" subtitle={`The latest happenings, achievements and updates from the ${ctx.school.name} community.`} />
      <section className="py-14">
        <div className="sv-container">
          {!posts.length ? (
            <p className="rounded-3xl border border-dashed p-12 text-center text-sm text-muted-foreground">No news stories have been published yet. Please check back soon.</p>
          ) : (
            <>
              {featured ? (
                <article className="group grid overflow-hidden rounded-[2rem] border bg-card shadow-soft lg:grid-cols-2">
                  <Link href={`${base}/news/${featured.slug}`} className="block">
                    <Img
                      src={featured.coverImage || "/images/news-reading.jpg"}
                      smSrc={(featured.coverImage || "/images/news-reading.jpg").replace(".jpg", "-sm.jpg")}
                      alt={featured.title}
                      width={1200}
                      height={800}
                      sizes="(max-width: 1024px) 100vw, 50vw"
                      priority
                      className="h-full transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </Link>
                  <div className="flex flex-col justify-center p-7 sm:p-10">
                    <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[rgb(var(--brand) / 0.1)] px-3 py-1 text-xs font-bold text-[rgb(var(--brand))]">
                      <CalendarDays className="h-3.5 w-3.5" /> {formatDate(featured.publishedAt ?? featured.createdAt)}
                    </span>
                    <h2 className="mt-4 text-balance text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">
                      <Link href={`${base}/news/${featured.slug}`} className="hover:text-[rgb(var(--brand))]">
                        {featured.title}
                      </Link>
                    </h2>
                    <p className="mt-3 text-pretty leading-relaxed text-muted-foreground">{featured.excerpt}</p>
                    <Link href={`${base}/news/${featured.slug}`} className="mt-6 inline-flex w-fit items-center gap-1.5 rounded-xl bg-[rgb(var(--brand))] px-5 py-2.5 text-sm font-bold text-[rgb(var(--brand-foreground))]">
                      Read full story <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </article>
              ) : null}

              {rest.length ? (
                <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {rest.map((post) => (
                    <article key={post.id} className="group flex flex-col overflow-hidden rounded-3xl border bg-card shadow-soft transition-all hover:-translate-y-1 hover:shadow-lift">
                      <Link href={`${base}/news/${post.slug}`} aria-label={post.title}>
                        <Img
                          src={post.coverImage || "/images/news-reading.jpg"}
                          smSrc={(post.coverImage || "/images/news-reading.jpg").replace(".jpg", "-sm.jpg")}
                          alt={post.title}
                          width={800}
                          height={500}
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                          className="transition-transform duration-500 group-hover:scale-105"
                        />
                      </Link>
                      <div className="flex flex-1 flex-col p-6">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[rgb(var(--brand))]">{formatDate(post.publishedAt ?? post.createdAt)}</p>
                        <h3 className="mt-1.5 text-lg font-extrabold leading-snug">
                          <Link href={`${base}/news/${post.slug}`} className="hover:text-[rgb(var(--brand))]">
                            {post.title}
                          </Link>
                        </h3>
                        <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-muted-foreground">{post.excerpt}</p>
                        <Link href={`${base}/news/${post.slug}`} className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-[rgb(var(--brand))]">
                          Read story <ArrowRight className="h-4 w-4" />
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              ) : null}
            </>
          )}
        </div>
      </section>
    </main>
  );
}
