import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import { requireTenant } from "@/lib/tenant";
import { getDb } from "@/db";
import { galleryItems, testimonials } from "@/db/schema";
import { Img } from "@/components/img";
import { PageHero } from "@/components/tenant/page-hero";

export const metadata: Metadata = { title: "Gallery" };
export const dynamic = "force-dynamic";

export default async function GalleryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requireTenant(slug);
  const db = await getDb();
  const items = await db.select().from(galleryItems).where(eq(galleryItems.schoolId, ctx.school.id)).orderBy(asc(galleryItems.sortOrder));
  const categories = Array.from(new Set(items.map((i) => i.category || "Campus")));
  const quotes = await db.select().from(testimonials).where(eq(testimonials.schoolId, ctx.school.id)).orderBy(asc(testimonials.sortOrder)).limit(4);

  return (
    <main id="main">
      <PageHero base={`/s/${slug}`} schoolName={ctx.school.name} crumb="Gallery" eyebrow="Photo gallery" title="Life in pictures" subtitle="Snapshots of learning, play, sports and celebration across our school community." />
      <section className="py-14">
        <div className="sv-container">
          {categories.length > 1 ? (
            <div className="mb-8 flex flex-wrap gap-2">
              {categories.map((c) => (
                <span key={c} className="rounded-full border bg-card px-3.5 py-1.5 text-xs font-bold capitalize text-muted-foreground">
                  {c}
                </span>
              ))}
            </div>
          ) : null}
          {items.length ? (
            <div className="columns-1 gap-5 sm:columns-2 lg:columns-3 [&>*]:mb-5">
              {items.map((g) => (
                <figure key={g.id} className="group break-inside-avoid overflow-hidden rounded-3xl border bg-card shadow-soft">
                  <Img
                    src={g.imageUrl}
                    smSrc={g.imageUrl.replace(".jpg", "-sm.jpg")}
                    alt={g.title}
                    width={1200}
                    height={g.sortOrder % 3 === 0 ? 900 : 800}
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="transition-transform duration-500 group-hover:scale-105"
                  />
                  <figcaption className="flex items-center justify-between gap-2 px-4 py-3">
                    <span className="text-sm font-bold">{g.title}</span>
                    <span className="shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-semibold capitalize text-muted-foreground">{g.category || "Campus"}</span>
                  </figcaption>
                </figure>
              ))}
            </div>
          ) : (
            <p className="rounded-3xl border border-dashed p-12 text-center text-sm text-muted-foreground">Photos from our school will appear here soon.</p>
          )}

          {quotes.length ? (
            <div className="mt-16">
              <h2 className="text-2xl font-extrabold tracking-tight">Captions from our community</h2>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                {quotes.map((q) => (
                  <blockquote key={q.id} className="rounded-2xl border bg-card p-5 text-sm shadow-soft">
                    <p className="leading-relaxed text-muted-foreground">&ldquo;{q.quote}&rdquo;</p>
                    <footer className="mt-3 text-xs font-bold">
                      {q.author} <span className="font-medium text-muted-foreground">· {q.role}</span>
                    </footer>
                  </blockquote>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </main>
  );
}
