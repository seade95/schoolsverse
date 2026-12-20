import Link from "next/link";
import { BRAND } from "@/config/brand";
import { cn } from "@/lib/utils";

export function LogoMark({ className, size = 36 }: { className?: string; size?: number }) {
  return (
    <span
      className={cn("relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[linear-gradient(135deg,hsl(var(--brand)),hsl(var(--brand-2)))] text-white shadow-soft", className)}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <svg viewBox="0 0 24 24" width={size * 0.6} height={size * 0.6} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 10 12 5 2 10l10 5 10-5Z" />
        <path d="M6 12v5c3 2 9 2 12 0v-5" />
        <path d="M22 10v6" />
      </svg>
    </span>
  );
}

export function Logo({ href = "/", className, showText = true, size = 36 }: { href?: string; className?: string; showText?: boolean; size?: number }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight", className)} aria-label={`${BRAND.name} home`}>
      <LogoMark size={size} />
      {showText ? (
        <span className="leading-none">
          {BRAND.name.slice(0, -5)}
          <span className="text-[hsl(var(--brand))]">{BRAND.name.slice(-5)}</span>
        </span>
      ) : null}
    </Link>
  );
}
