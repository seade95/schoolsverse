/**
 * Single source of truth for the platform brand.
 * Change the values here to rebrand the entire platform.
 */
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
    brand: "#4f46e5",
    brand2: "#7c3aed",
    accent: "#f59e0b",
  },
  socials: {
    x: "https://x.com/schoolsverse",
    linkedin: "https://www.linkedin.com/company/schoolsverse",
    instagram: "https://instagram.com/schoolsverse",
    facebook: "https://facebook.com/schoolsverse",
  },
} as const;

export type Brand = typeof BRAND;
