import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: ["/api/", "/platform/", "/onboarding/", "/s/*/admin", "/s/*/teacher", "/s/*/student", "/s/*/parent", "/s/*/login", "/s/*/portal", "/s/*/apply/status"] },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
