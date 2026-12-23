import { requireTenant } from "@/lib/tenant";
import { resolvePortal } from "@/lib/rbac";
import { TenantFooter, TenantHeader, type ChromeLink, type TenantChromeSchool } from "@/components/tenant/public-chrome";

export default async function PublicTenantLayout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requireTenant(slug);
  const { school } = ctx;
  const base = `/s/${slug}`;
  const social = (school.socialJson ?? {}) as TenantChromeSchool["social"];
  const chromeSchool: TenantChromeSchool = {
    name: school.name,
    slug: school.slug,
    motto: school.motto,
    logoUrl: school.logoUrl,
    email: school.email,
    phone: school.phone,
    address: school.address,
    city: school.city,
    state: school.state,
    social,
  };
  const nav: ChromeLink[] = [
    { href: base, label: "Home" },
    { href: `${base}/about`, label: "About" },
    { href: `${base}/admissions`, label: "Admissions" },
    { href: `${base}/news`, label: "News" },
    { href: `${base}/events`, label: "Events" },
    { href: `${base}/gallery`, label: "Gallery" },
    { href: `${base}/contact`, label: "Contact" },
  ];
  const portal = resolvePortal(ctx.roles, ctx.activeRole);
  const isMember = Boolean(ctx.user && portal);
  const portalLabel =
    portal === "admin"
      ? "Admin portal"
      : portal === "teacher"
      ? "Teacher portal"
      : portal === "student"
      ? "Student portal"
      : portal === "librarian"
      ? "Library portal"
      : portal === "registrar"
      ? "Registrar portal"
      : "Parent portal";
  const cta = {
    apply: `${base}/apply`,
    portalLabel,
    portalHref: `${base}/${portal ?? "portal"}`,
    loginHref: `${base}/login`,
    isMember,
  };
  const quick: ChromeLink[] = [
    { href: base, label: "Home" },
    { href: `${base}/about`, label: "About us" },
    { href: `${base}/admissions`, label: "Admissions" },
    { href: `${base}/news`, label: "News & blog" },
    { href: `${base}/events`, label: "School calendar" },
    { href: `${base}/gallery`, label: "Photo gallery" },
    { href: `${base}/contact`, label: "Contact us" },
    { href: `${base}/check-result`, label: "Check result" },
  ];
  return (
    <div className="flex min-h-dvh flex-col">
      <TenantHeader school={chromeSchool} nav={nav} cta={cta} portal={isMember && portal ? [{ href: `${base}/${portal}`, label: portalLabel }] : undefined} />
      <div className="flex-1">{children}</div>
      <TenantFooter school={chromeSchool} levels={ctx.levels} quick={quick} base={base} />
    </div>
  );
}
