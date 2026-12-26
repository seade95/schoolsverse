import Link from "next/link";
import { BRAND } from "@/config/brand";
import { cn } from "@/lib/utils";

export function LogoMark({ className, size = 36 }: { className?: string; size?: number }) {
  return (
    <span
      className={cn("relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-control bg-brand text-brand-foreground shadow-soft", className)}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <img
        src="/SchoolsVerse-Glossy-3D-Logo.png"
        alt="Schoolsverse logo"
        width={size * 0.6}
        height={size * 0.6}
        loading="lazy"
        decoding="auto"
        style={{ background: 'transparent' }}
      />
    </span>
  );
}

export function Logo({ href = "/", className, showText = true, size = 36 }: { href?: string; className?: string; showText?: boolean; size?: number }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-ink no-underline hover:no-underline", className)} aria-label={`${BRAND.name} home`}>
      <LogoMark size={size} />
      {showText ? (
        <span className="leading-none">
          {BRAND.name.slice(0, -5)}
          <span className="text-brand">{BRAND.name.slice(-5)}</span>
        </span>
      ) : null}
    </Link>
  );
}
