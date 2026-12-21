import type { Metadata } from "next";
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { getTenantContext } from "@/lib/tenant";
import { tenantBrandStyle } from "@/lib/brand";
import { getDb } from "@/db";
import { cmsContent } from "@/db/schema";
import { SuspendedNotice } from "@/components/tenant/suspended";

type Params = { slug: string };

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const ctx = await getTenantContext(slug);
  if (!ctx) return { title: "School not found" };
  const db = await getDb();
  const seo = (
    await db
      .select()
      .from(cmsContent)
      .where(and(eq(cmsContent.schoolId, ctx.school.id), eq(cmsContent.section, "seo")))
      .limit(1)
  )[0];
  const seoData = (seo?.contentJson ?? {}) as { title?: string; description?: string };
  const title = seoData.title || `${ctx.school.name} — ${ctx.school.motto || "Admissions open"}`;
  const description =
    seoData.description ||
    ctx.school.motto ||
    `${ctx.school.name} in ${[ctx.school.city, ctx.school.state].filter(Boolean).join(", ")}. Admissions, news, events and parent portal.`;
  const base = (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return {
    title: { default: title, template: `%s · ${ctx.school.name}` },
    description,
    alternates: { canonical: `${base}/s/${slug}` },
    openGraph: {
      title,
      description,
      siteName: ctx.school.name,
      type: "website",
      url: `${base}/s/${slug}`,
      images: ctx.school.logoUrl ? [{ url: ctx.school.logoUrl }] : undefined,
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function TenantLayout({ children, params }: { children: React.ReactNode; params: Promise<Params> }) {
  const { slug } = await params;
  const ctx = await getTenantContext(slug);
  if (!ctx) notFound();
  const { school } = ctx;
  const style = tenantBrandStyle(school);
  const isSuspended = school.status === "suspended" && !ctx.user?.isSuperAdmin;

  if (isSuspended) {
    return (
      <div style={style} className="min-h-dvh bg-background text-foreground">
        <SuspendedNotice school={{ name: school.name, motto: school.motto, reason: school.suspendedReason, email: school.email, phone: school.phone }} />
      </div>
    );
  }

  return (
    <div style={style} data-tenant={school.slug} className="min-h-dvh bg-background text-foreground">
      {children}
    </div>
  );
}
