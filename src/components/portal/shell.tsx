"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as Icons from "lucide-react";
import { Bell, ChevronDown, ExternalLink, LogOut, Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { ROLE_LABELS, type Role } from "@/lib/rbac";
import type { PortalNavGroup } from "@/components/portal/nav";
import { logoutAndRedirect } from "@/actions/session";
import { switchRoleAndRedirect } from "@/actions/portal";
import { ConfirmForm } from "@/components/action-form";

type IconComp = React.ComponentType<{ className?: string }>;

function LucideIcon({ name, className }: { name: string; className?: string }) {
  const map = Icons as unknown as Record<string, IconComp>;
  const C = map[name] ?? Icons.Circle;
  return <C className={className} />;
}

export interface ShellUser {
  name: string;
  email: string;
  isSuperAdmin: boolean;
}

export function PortalShell({
  school,
  slug,
  portal,
  user,
  roles,
  activeRole,
  nav,
  unread,
  children,
}: {
  school: { name: string; logoUrl: string | null };
  slug: string;
  portal: "admin" | "teacher" | "student" | "parent";
  user: ShellUser;
  roles: Role[];
  activeRole: Role | null;
  nav: PortalNavGroup[];
  unread: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const base = `/s/${slug}`;
  const portalLabel = portal === "admin" ? "Admin" : portal === "teacher" ? "Teacher" : portal === "student" ? "Student" : "Parent";

  React.useEffect(() => {
    setOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  const isActive = (href: string, exact?: boolean) => {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const initials = user.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

  const sidebar = (
    <div className="flex h-full flex-col">
      <Link href={`${base}/${portal}`} className="flex items-center gap-3 border-b px-5 py-4">
        {school.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={school.logoUrl} alt="" className="h-10 w-10 rounded-xl object-cover" />
        ) : (
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[linear-gradient(135deg,hsl(var(--brand)),hsl(var(--brand-2)))] text-sm font-extrabold text-[hsl(var(--brand-foreground))]">
            {school.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("")}
          </span>
        )}
        <span className="min-w-0">
          <span className="block truncate text-sm font-extrabold leading-tight">{school.name}</span>
          <span className="block text-[11px] font-bold uppercase tracking-wider text-[hsl(var(--brand))]">{portalLabel} portal</span>
        </span>
      </Link>

      <nav aria-label={`${portalLabel} portal`} className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {nav.map((group) => (
          <div key={group.label}>
            <p className="px-2.5 pb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{group.label}</p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = isActive(item.href, item.exact);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-semibold transition-colors",
                        active
                          ? "bg-[hsl(var(--brand))] text-[hsl(var(--brand-foreground))] shadow-sm"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground",
                      )}
                    >
                      <LucideIcon name={item.icon} className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t p-3">
        <Link
          href={base}
          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <ExternalLink className="h-3.5 w-3.5" /> View school website
        </Link>
        {user.isSuperAdmin ? (
          <Link href="/platform" className="mt-0.5 flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground">
            <Icons.Shield className="h-3.5 w-3.5" /> Platform console
          </Link>
        ) : null}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-dvh bg-muted/30">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 border-r bg-background lg:block">{sidebar}</aside>

      {/* Mobile drawer */}
      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Portal navigation">
          <button type="button" aria-label="Close navigation" className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[17rem] max-w-[85vw] border-r bg-background shadow-2xl">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close navigation"
              className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-lg border bg-background"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebar}
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur-xl">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setOpen(true)}
                aria-label="Open navigation"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold">{school.name}</p>
                <p className="hidden text-[11px] font-semibold text-muted-foreground sm:block">
                  {portalLabel} portal{activeRole ? ` · ${ROLE_LABELS[activeRole]}` : ""}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href={`${base}/${portal}/notifications`}
                aria-label={`Notifications${unread ? ` (${unread} unread)` : ""}`}
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border bg-background hover:bg-muted"
              >
                <Bell className="h-4 w-4" />
                {unread > 0 ? (
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
                    {unread > 9 ? "9+" : unread}
                  </span>
                ) : null}
              </Link>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                  className="flex h-10 items-center gap-2 rounded-xl border bg-background px-2 hover:bg-muted"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[hsl(var(--brand)/0.14)] text-xs font-bold text-[hsl(var(--brand))]">{initials || "U"}</span>
                  <span className="hidden text-left sm:block">
                    <span className="block max-w-[140px] truncate text-xs font-bold leading-tight">{user.name}</span>
                    <span className="block max-w-[140px] truncate text-[10px] text-muted-foreground">{activeRole ? ROLE_LABELS[activeRole] : user.email}</span>
                  </span>
                  <ChevronDown className="hidden h-3.5 w-3.5 text-muted-foreground sm:block" />
                </button>

                {menuOpen ? (
                  <div role="menu" className="absolute right-0 top-12 z-50 w-72 rounded-2xl border bg-background p-2 shadow-2xl">
                    <div className="border-b px-3 py-2.5">
                      <p className="truncate text-sm font-bold">{user.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                    </div>

                    {roles.length > 1 ? (
                      <div className="border-b px-1 py-2">
                        <p className="px-2 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Switch role</p>
                        {roles.map((role) => (
                          <form key={role} action={switchRoleAndRedirect}>
                            <input type="hidden" name="slug" value={slug} />
                            <input type="hidden" name="role" value={role} />
                            <button
                              type="submit"
                              className={cn(
                                "flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-semibold hover:bg-muted",
                                role === activeRole && "bg-[hsl(var(--brand)/0.08)] text-[hsl(var(--brand))]",
                              )}
                            >
                              {ROLE_LABELS[role]}
                              {role === activeRole ? <Icons.Check className="h-3.5 w-3.5" /> : null}
                            </button>
                          </form>
                        ))}
                      </div>
                    ) : null}

                    <div className="px-1 py-1.5">
                      <Link href={`${base}/${portal}/notifications`} className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold hover:bg-muted">
                        <Bell className="h-3.5 w-3.5" /> Notifications {unread ? `(${unread})` : ""}
                      </Link>
                      <Link href="/settings/security" className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold hover:bg-muted">
                        <Icons.ShieldCheck className="h-3.5 w-3.5" /> Account &amp; security
                      </Link>
                      <form action={logoutAndRedirect}>
                        <input type="hidden" name="redirect" value="/" />
                        <button type="submit" className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-destructive hover:bg-destructive/10">
                          <LogOut className="h-3.5 w-3.5" /> Sign out
                        </button>
                      </form>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </header>

        {menuOpen ? <button type="button" aria-hidden tabIndex={-1} className="fixed inset-0 z-20 cursor-default" onClick={() => setMenuOpen(false)} /> : null}

        <main id="main" className="mx-auto w-full max-w-[1500px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>

        <footer className="border-t px-4 py-4 text-center text-[11px] text-muted-foreground sm:px-6">
          {school.name} · Powered by Schoolsverse ·{" "}
          <Link href="/settings/security" className="hover:underline">
            Security &amp; 2FA
          </Link>
        </footer>
      </div>
    </div>
  );
}

/** Small client helper: logout from inside forms. */
export function LogoutForm() {
  return (
    <form action={logoutAndRedirect}>
      <input type="hidden" name="redirect" value="/" />
      <button type="submit" className="flex h-10 items-center gap-2 rounded-xl border px-3 text-sm font-semibold hover:bg-muted">
        <LogOut className="h-4 w-4" /> Sign out
      </button>
    </form>
  );
}

export { ConfirmForm };
