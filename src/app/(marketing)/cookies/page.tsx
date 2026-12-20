import type { Metadata } from "next";
import { LegalShell } from "../legal-shell";
import { BRAND } from "@/config/brand";

export const metadata: Metadata = { title: "Cookie Policy", description: `How ${BRAND.name} uses cookies and local storage.` };

export default function CookiesPage() {
  return (
    <LegalShell title="Cookie Policy" updated="20 December 2026">
      <p>
        This policy explains how {BRAND.name} uses cookies and similar technologies such as local storage.
      </p>
      <h2>1. Strictly necessary cookies</h2>
      <ul>
        <li><strong>sv_session</strong> — an HttpOnly, SameSite=Lax cookie that keeps you signed in. It expires after 30 days or when you log out. It cannot be disabled because the portals cannot work without it.</li>
        <li><strong>Security cookies</strong> — used to protect forms against abuse and to rate-limit repeated requests.</li>
      </ul>
      <h2>2. Preference storage</h2>
      <ul>
        <li><strong>theme</strong> — remembers whether you chose light mode, dark mode or to follow your system setting.</li>
      </ul>
      <h2>3. Service worker and offline cache</h2>
      <p>
        When you install {BRAND.name} as an app, a service worker caches static assets and an offline page so the app opens on poor connections. Cached
        pages never contain another school&rsquo;s data and signed-in portal pages are not cached.
      </p>
      <h2>4. Analytics and advertising</h2>
      <p>We do not use advertising cookies or third-party tracking pixels. Aggregate performance metrics are collected without identifying individuals.</p>
      <h2>5. Managing cookies</h2>
      <p>
        You can clear or block cookies in your browser settings. Blocking the session cookie will prevent you from signing in to your school&rsquo;s portal.
      </p>
      <p>Questions? Contact privacy@{BRAND.domain}.</p>
    </LegalShell>
  );
}
