import { and, eq, like, sql } from "drizzle-orm";
import type { AppDb } from "@/db";
import { students } from "@/db/schema";

/** Next sequential admission number for a school, following the configured pattern. */
export async function nextAdmissionNumber(db: AppDb, schoolId: string, pattern: string): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = pattern.replace("{YEAR}", String(year)).replace(/\{SEQ:\d+\}/, "");
  const likePrefix = `${prefix.replace(/[%_]/g, "")}%`;
  const rows = await db
    .select({ admissionNumber: students.admissionNumber })
    .from(students)
    .where(and(eq(students.schoolId, schoolId), like(students.admissionNumber, likePrefix)));
  let max = 0;
  for (const r of rows) {
    const tail = r.admissionNumber.slice(prefix.length);
    const n = parseInt(tail.replace(/\D/g, ""), 10);
    if (!Number.isNaN(n) && n > max) max = n;
  }
  const seq = max + 1;
  const rendered = pattern
    .replace("{YEAR}", String(year))
    .replace(/\{SEQ:(\d+)\}/, (_m, w) => String(seq).padStart(Number(w), "0"))
    .replace(/\{SEQ\}/, String(seq));
  return rendered;
}

/** Unique slugger used for news posts and resources. */
export async function uniqueSlug(db: AppDb, table: "news_posts" | "resources", schoolId: string, base: string, excludeId?: string): Promise<string> {
  // Kept simple and safe: appends numeric suffixes until free.
  const clean = base
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70) || "post";
  const { newsPosts, resources } = await import("@/db/schema");
  for (let i = 0; i < 50; i++) {
    const candidate = i === 0 ? clean : `${clean}-${i + 1}`;
    const existing =
      table === "news_posts"
        ? await db
            .select({ id: newsPosts.id })
            .from(newsPosts)
            .where(and(eq(newsPosts.schoolId, schoolId), eq(newsPosts.slug, candidate)))
            .limit(1)
        : await db
            .select({ id: resources.id })
            .from(resources)
            .where(and(eq(resources.schoolId, schoolId), eq(resources.title, candidate)))
            .limit(1);
    if (!existing[0] || existing[0].id === excludeId) return candidate;
  }
  return `${clean}-${Date.now().toString(36)}`;
}

export async function countRows(db: AppDb, table: any, where: any): Promise<number> {
  const rows = await db.select({ n: sql<number>`count(*)` }).from(table).where(where);
  return Number(rows[0]?.n ?? 0);
}
