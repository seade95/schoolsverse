export const RESERVED_SLUGS = new Set([
  "www", "app", "admin", "api", "dashboard", "login", "logout", "signin", "signup", "register",
  "platform", "demo", "s", "static", "assets", "images", "docs", "support", "help", "status",
  "billing", "pay", "payments", "webhooks", "mail", "email", "cdn", "blog", "about", "pricing",
  "terms", "privacy", "cookies", "legal", "onboarding", "portal", "portals", "schools", "school",
  "test", "staging", "dev", "public", "auth", "oauth", "ftp", "ns1", "mx", "root", "system",
  "check-slug", "apply", "offline", "manifest", "robots", "sitemap", "favicon", "health",
  "superadmin", "internal", "localhost",
]);

export const SLUG_MIN = 3;
export const SLUG_MAX = 40;

/** Returns a human-readable error, or null when valid. */
export function validateSlug(raw: string): string | null {
  const slug = raw.trim();
  if (!slug) return "Choose a web address for your school.";
  if (slug !== slug.toLowerCase()) return "Use lowercase letters only.";
  if (slug.length < SLUG_MIN) return `Must be at least ${SLUG_MIN} characters.`;
  if (slug.length > SLUG_MAX) return `Must be at most ${SLUG_MAX} characters.`;
  if (!/^[a-z0-9-]+$/.test(slug)) return "Use only letters, numbers and hyphens (no spaces or symbols).";
  if (slug.startsWith("-") || slug.endsWith("-")) return "Cannot start or end with a hyphen.";
  if (slug.includes("--")) return "Avoid consecutive hyphens.";
  if (/^\d+$/.test(slug)) return "Include at least one letter.";
  if (RESERVED_SLUGS.has(slug)) return "That address is reserved. Try another one.";
  return null;
}

export function normalizeSlug(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SLUG_MAX)
    .replace(/-+$/g, "");
}

/** Extract a tenant slug from a hostname for subdomain-based routing. */
export function slugFromHost(host: string, rootDomain: string): string | null {
  const hostname = host.split(":")[0].toLowerCase();
  const root = rootDomain.split(":")[0].toLowerCase().replace(/^www\./, "");
  if (!hostname.endsWith(`.${root}`)) return null;
  const sub = hostname.slice(0, -(root.length + 1));
  if (!sub || sub.includes(".")) return null;
  if (sub === "www" || RESERVED_SLUGS.has(sub)) return null;
  return sub;
}
