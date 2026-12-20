import type { MetadataRoute } from "next";
import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { newsPosts, schools } from "@/db/schema";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const entries: MetadataRoute.Sitemap = [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/signup`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${base}/login`, changeFrequency: "yearly", priority: 0.4 },
    { url: `${base}/privacy`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/terms`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/cookies`, changeFrequency: "yearly", priority: 0.3 },
  ];
  try {
    const db = await getDb();
    const active = await db.select({ id: schools.id, slug: schools.slug, updatedAt: schools.updatedAt }).from(schools).where(and(eq(schools.status, "active"), isNull(schools.deletedAt)));
    for (const s of active) {
      entries.push({ url: `${base}/s/${s.slug}`, lastModified: s.updatedAt, changeFrequency: "weekly", priority: 0.8 });
      for (const p of ["about", "admissions", "news", "events", "gallery", "contact"]) {
        entries.push({ url: `${base}/s/${s.slug}/${p}`, changeFrequency: "weekly", priority: 0.5 });
      }
      const posts = await db.select({ slug: newsPosts.slug, updatedAt: newsPosts.updatedAt }).from(newsPosts).where(and(eq(newsPosts.schoolId, s.id), eq(newsPosts.status, "published")));
      for (const post of posts) entries.push({ url: `${base}/s/${s.slug}/news/${post.slug}`, lastModified: post.updatedAt, priority: 0.4 });
    }
  } catch (err) {
    console.error("[sitemap]", err);
  }
  return entries;
}

