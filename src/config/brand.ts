/**
 * Single source of truth for the platform brand.
 * Colours come from src/lib/design-tokens.ts — never hard-code hex here.
 */
import { PALETTE, DEFAULT_ACCENT } from "@/lib/design-tokens";

export const BRAND = {
  name: "Schoolsverse",
  shortName: "Schoolsverse",
  tagline: "Every school. One universe.",
  description:
    "Schoolsverse is the all-in-one school management platform for African schools — admissions, attendance, results, report cards, fees, CBT and parent communication in one branded portal.",
  legalName: "Schoolsverse Technologies Ltd.",
  domain: process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "schoolsverse.app",
  supportEmail: "hello@schoolsverse.app",
  demoSlug: "demo",
  defaultTimezone: "Africa/Lagos",
  defaultCurrency: "NGN",
  locale: "en-NG",
  colors: {
    brand: DEFAULT_ACCENT,
    brandDark: PALETTE.green900,
    light: PALETTE.lightgreen100,
    background: PALETTE.milk,
    ink: PALETTE.ink,
    accent: PALETTE.green500,
  },
  socials: {
    x: "https://x.com/schoolsverse",
    linkedin: "https://www.linkedin.com/company/schoolsverse",
    instagram: "https://instagram.com/schoolsverse",
    facebook: "https://facebook.com/schoolsverse",
  },
} as const;

export type Brand = typeof BRAND;
