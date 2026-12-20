import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { plans } from "@/db/schema";
import { LandingNav } from "@/components/marketing/navbar";
import { Hero } from "@/components/marketing/hero";
import {
  FinalCTA,
  FAQ,
  Features,
  Footer,
  HowItWorks,
  LevelsSection,
  MultiTenant,
  NigeriaReady,
  PortalsSection,
  Pricing,
  Testimonials,
  TrustStrip,
  type PricingPlan,
} from "@/components/marketing/sections";
import { PLAN_ROWS } from "@/db/seed";
import { BRAND } from "@/config/brand";

export const metadata: Metadata = {
  title: `${BRAND.name} — ${BRAND.tagline}`,
  description: BRAND.description,
  alternates: { canonical: "/" },
};

export const dynamic = "force-dynamic";

async function loadPlans(): Promise<PricingPlan[]> {
  try {
    const db = await getDb();
    const rows = await db.select().from(plans).where(eq(plans.isActive, true)).orderBy(asc(plans.sortOrder));
    if (rows.length) {
      return rows.map((p) => ({
        code: p.code,
        name: p.name,
        description: p.description,
        priceMonthly: p.priceMonthly,
        priceAnnual: p.priceAnnual,
        maxStudents: p.maxStudents,
        features: p.featuresJson ?? [],
      }));
    }
  } catch (err) {
    console.error("[home] could not load plans, using defaults", err);
  }
  return PLAN_ROWS.map((p) => ({ ...p, features: p.features }));
}

export default async function HomePage() {
  const pricing = await loadPlans();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: BRAND.name,
    applicationCategory: "EducationalApplication",
    operatingSystem: "Web",
    description: BRAND.description,
    offers: pricing
      .filter((p) => p.priceMonthly > 0)
      .map((p) => ({ "@type": "Offer", name: p.name, price: p.priceMonthly, priceCurrency: "NGN" })),
    publisher: { "@type": "Organization", name: BRAND.legalName, url: process.env.NEXT_PUBLIC_APP_URL ?? `https://${BRAND.domain}` },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <LandingNav />
      <main id="main">
        <Hero />
        <TrustStrip />
        <Features />
        <LevelsSection />
        <PortalsSection />
        <HowItWorks />
        <MultiTenant />
        <NigeriaReady />
        <Pricing plans={pricing} />
        <Testimonials />
        <FAQ />
        <FinalCTA />
      </main>
      <Footer />
    </>
  );
}
