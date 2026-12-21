"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, CreditCard, LayoutDashboard, LifeBuoy, Megaphone, Package, ScrollText } from "lucide-react";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/platform", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/platform/schools", label: "Schools", icon: Building2 },
  { href: "/platform/plans", label: "Plans", icon: Package },
  { href: "/platform/invoices", label: "Invoices", icon: CreditCard },
  { href: "/platform/support", label: "Support", icon: LifeBuoy },
  { href: "/platform/announcements", label: "Announcements", icon: Megaphone },
  { href: "/platform/audit", label: "Audit log", icon: ScrollText },
];

export function PlatformNav({ openTickets = 0 }: { openTickets?: number }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Platform admin" className="flex gap-1 overflow-x-auto lg:flex-col">
      {LINKS.map((l) => {
        const active = l.exact ? pathname === l.href : pathname === l.href || pathname.startsWith(`${l.href}/`);
        const Icon = l.icon;
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold transition-colors",
              active ? "bg-[hsl(var(--brand))] text-[hsl(var(--brand-foreground))] shadow-soft" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon className="h-4 w-4" />
            <span>{l.label}</span>
            {l.href === "/platform/support" && openTickets > 0 ? (
              <span className={cn("ml-auto rounded-full px-1.5 py-0.5 text-[10px] font-bold", active ? "bg-black/20" : "bg-rose-500/15 text-rose-600")}>{openTickets}</span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
