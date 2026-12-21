"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Facebook, Instagram, Linkedin, Mail, MapPin, Menu, Phone, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { BRAND } from "@/config/brand";
import type { LevelKey } from "@/lib/levels";

export interface TenantChromeSchool {
  name: string;
  slug: string;
  motto: string;
  logoUrl: string | null;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  social: { facebook?: string; instagram?: string; x?: string; linkedin?: string };
}

export interface ChromeLink {
  href: string;
  label: string;
}

export function SchoolCrest({ name, logoUrl, className }: { name: string; logoUrl?: string | null; className?: string }) {
  if (logoUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={logoUrl} alt={`${name} logo`} className={cn("h-11 w-11 rounded-xl object-cover", className)} width={44} height={44} />;
  }
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
  return (
    <span
      className={cn(
        "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-base font-extrabold shadow-soft",
        "bg-[linear-gradient(135deg,hsl(var(--brand)),hsl(var(--brand-2)))] text-[hsl(var(--brand-foreground))]",
        className,
      )}
      aria-hidden
    >
      {letters || "S"}
    </span>
  );
}

export function TenantHeader({
  school,
  nav,
  cta,
  portal,
}: {
  school: TenantChromeSchool;
  nav: ChromeLink[];
  cta: { apply: string; portalLabel: string; portalHref: string; loginHref: string; isMember: boolean };
  portal?: ChromeLink[];
}) {
  const [open, setOpen] = React.useState(false);
  const pathname = usePathname();

  React.useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const isActive = (href: string) => {
    if (href.endsWith(`/s/${school.slug}`)) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur-xl supports-[backdrop-filter]:bg-background/75">
      {/* Contact strip */}
      <div className="hidden bg-[linear-gradient(90deg,hsl(var(--brand)),hsl(var(--brand-2)))] text-[hsl(var(--brand-foreground))] md:block">
        <div className="sv-container flex h-9 items-center justify-between text-xs font-medium">
          <div className="flex items-center gap-5 opacity-95">
            {school.phone ? (
              <a href={`tel:${school.phone.replace(/\s+/g, "")}`} className="inline-flex items-center gap-1.5 hover:underline">
                <Phone className="h-3.5 w-3.5" /> {school.phone}
              </a>
            ) : null}
            {school.email ? (
              <a href={`mailto:${school.email}`} className="inline-flex items-center gap-1.5 hover:underline">
                <Mail className="h-3.5 w-3.5" /> {school.email}
              </a>
            ) : null}
          </div>
          <div className="flex items-center gap-1">
            {school.social.facebook ? (
              <a href={school.social.facebook} target="_blank" rel="noopener noreferrer" aria-label={`${school.name} on Facebook`} className="rounded-md p-1.5 hover:bg-white/20">
                <Facebook className="h-3.5 w-3.5" />
              </a>
            ) : null}
            {school.social.instagram ? (
              <a href={school.social.instagram} target="_blank" rel="noopener noreferrer" aria-label={`${school.name} on Instagram`} className="rounded-md p-1.5 hover:bg-white/20">
                <Instagram className="h-3.5 w-3.5" />
              </a>
            ) : null}
            {school.social.linkedin ? (
              <a href={school.social.linkedin} target="_blank" rel="noopener noreferrer" aria-label={`${school.name} on LinkedIn`} className="rounded-md p-1.5 hover:bg-white/20">
                <Linkedin className="h-3.5 w-3.5" />
              </a>
            ) : null}
            <span className="ml-2 rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold">{school.motto || "Admissions open"}</span>
          </div>
        </div>
      </div>

      <div className="sv-container flex h-[4.5rem] items-center justify-between gap-3 py-3">
        <Link href={`/s/${school.slug}`} className="flex min-w-0 items-center gap-3">
          <SchoolCrest name={school.name} logoUrl={school.logoUrl} />
          <span className="min-w-0">
            <span className="block truncate text-base font-extrabold leading-tight tracking-tight sm:text-lg">{school.name}</span>
            <span className="hidden truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground sm:block">
              {[school.city, school.state].filter(Boolean).join(", ") || "Nigeria"}
            </span>
          </span>
        </Link>

        <nav aria-label="School website" className="hidden items-center gap-1 lg:flex">
          {nav.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={cn(
                "rounded-lg px-3 py-2 text-sm font-semibold transition-colors",
                isActive(l.href) ? "bg-[hsl(var(--brand)/0.1)] text-[hsl(var(--brand))]" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href={cta.isMember ? cta.portalHref : cta.loginHref}
            className="hidden h-10 items-center rounded-xl border px-3.5 text-sm font-semibold hover:bg-muted sm:inline-flex"
          >
            {cta.isMember ? cta.portalLabel : "Portal login"}
          </Link>
          <Link
            href={cta.apply}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[hsl(var(--brand))] px-4 text-sm font-bold text-[hsl(var(--brand-foreground))] shadow-glow transition-transform hover:-translate-y-0.5"
          >
            Apply <ArrowRight className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="tenant-mobile-nav"
            aria-label={open ? "Close menu" : "Open menu"}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border lg:hidden"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open ? (
        <div id="tenant-mobile-nav" className="border-t bg-background lg:hidden">
          <nav aria-label="Mobile" className="sv-container grid gap-1 py-4">
            {nav.map((l) => (
              <Link key={l.href} href={l.href} className={cn("rounded-xl px-3 py-2.5 text-sm font-semibold", isActive(l.href) ? "bg-[hsl(var(--brand)/0.1)] text-[hsl(var(--brand))]" : "hover:bg-muted")}>
                {l.label}
              </Link>
            ))}
            {portal?.map((l) => (
              <Link key={l.href} href={l.href} className="rounded-xl px-3 py-2.5 text-sm font-semibold text-muted-foreground hover:bg-muted">
                {l.label}
              </Link>
            ))}
            <Link href={cta.isMember ? cta.portalHref : cta.loginHref} className="mt-2 inline-flex h-11 items-center justify-center rounded-xl border text-sm font-semibold">
              {cta.isMember ? cta.portalLabel : "Portal login"}
            </Link>
          </nav>
        </div>
      ) : null}
    </header>
  );
}

export function TenantFooter({
  school,
  levels,
  quick,
  base,
}: {
  school: TenantChromeSchool;
  levels: LevelKey[];
  quick: ChromeLink[];
  base: string;
}) {
  const year = new Date().getFullYear();
  return (
    <footer className="relative mt-24 overflow-hidden bg-[linear-gradient(160deg,#0b1020_0%,#151b3b_60%,hsl(var(--brand))_140%)] text-white">
      <div className="pointer-events-none absolute inset-0 sv-grid-bg opacity-[0.07]" aria-hidden />
      <div className="sv-container relative grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="flex items-center gap-3">
            <SchoolCrest name={school.name} logoUrl={school.logoUrl} />
            <div>
              <p className="text-lg font-extrabold tracking-tight">{school.name}</p>
              <p className="text-xs text-white/60">{school.motto}</p>
            </div>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-white/65">
            {[school.address, school.city, school.state].filter(Boolean).join(", ")}
          </p>
          <div className="mt-4 space-y-1.5 text-sm">
            {school.phone ? (
              <a href={`tel:${school.phone.replace(/\s+/g, "")}`} className="flex items-center gap-2 text-white/80 hover:text-white">
                <Phone className="h-4 w-4" /> {school.phone}
              </a>
            ) : null}
            {school.email ? (
              <a href={`mailto:${school.email}`} className="flex items-center gap-2 text-white/80 hover:text-white">
                <Mail className="h-4 w-4" /> {school.email}
              </a>
            ) : null}
          </div>
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-amber-300">Explore</p>
          <ul className="mt-4 space-y-2.5 text-sm">
            {quick.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="text-white/75 transition-colors hover:text-white">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-amber-300">Our levels</p>
          <ul className="mt-4 space-y-2.5 text-sm">
            {levels.length ? (
              levels.map((l) => (
                <li key={l}>
                  <Link href={`${base}/#levels`} className="capitalize text-white/75 transition-colors hover:text-white">
                    {l === "kg" ? "Kindergarten" : l === "jss" ? "Junior Secondary" : l === "sss" ? "Senior Secondary" : l}
                  </Link>
                </li>
              ))
            ) : (
              <li className="text-white/60">All-through education</li>
            )}
          </ul>
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-amber-300">School portals</p>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li>
              <Link href={`${base}/login`} className="text-white/75 transition-colors hover:text-white">
                Parent portal
              </Link>
            </li>
            <li>
              <Link href={`${base}/login?portal=student`} className="text-white/75 transition-colors hover:text-white">
                Student portal
              </Link>
            </li>
            <li>
              <Link href={`${base}/login?portal=teacher`} className="text-white/75 transition-colors hover:text-white">
                Teacher portal
              </Link>
            </li>
            <li>
              <Link href={`${base}/login?portal=admin`} className="text-white/75 transition-colors hover:text-white">
                Staff &amp; admin portal
              </Link>
            </li>
            <li>
              <Link href={`${base}/check-result`} className="text-white/75 transition-colors hover:text-white">
                Check result
              </Link>
            </li>
          </ul>
          <Link href={`${base}/apply`} className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-slate-900 hover:bg-amber-50">
            Apply for admission <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      <div className="relative border-t border-white/10">
        <div className="sv-container flex flex-col items-center justify-between gap-2 py-5 text-xs text-white/55 sm:flex-row">
          <p>
            © {year} {school.name}. All rights reserved.
          </p>
          <p className="flex items-center gap-2">
            <MapPin className="h-3.5 w-3.5" /> {[school.city, school.state].filter(Boolean).join(", ") || "Nigeria"}
            <span className="mx-1">·</span>
            Powered by{" "}
            <Link href="/" className="font-semibold text-white/80 hover:text-white">
              {BRAND.name}
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
