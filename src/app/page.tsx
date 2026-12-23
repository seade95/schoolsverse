import type { Metadata } from "next";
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
import { BRAND } from "@/config/brand";

export const metadata: Metadata = {
  title: `${BRAND.name} - ${BRAND.tagline}`,
  description: BRAND.description,
  alternates: { canonical: "/" },
};

const pricing: PricingPlan[] = [
  { code: "trial", name: "Free trial", description: "14 days. No card needed.", priceMonthly: 0, priceAnnual: 0, maxStudents: 50, features: ["Up to 50 students", "All core modules", "Email support"] },
  { code: "starter", name: "Starter", description: "For small schools getting organised.", priceMonthly: 15000, priceAnnual: 150000, maxStudents: 150, features: ["Up to 150 students", "All core modules", "Parent portal", "Email support"] },
  { code: "growth", name: "Growth", description: "For growing schools that need more.", priceMonthly: 35000, priceAnnual: 350000, maxStudents: 500, features: ["Up to 500 students", "Everything in Starter", "CBT exams", "Priority support"] },
  { code: "enterprise", name: "Enterprise", description: "For large schools and groups.", priceMonthly: 75000, priceAnnual: 750000, maxStudents: 2000, features: ["Up to 2,000 students", "Everything in Growth", "Custom domain", "Dedicated support"] },
];

export default function HomePage() {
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
