import Link from "next/link";
import { ChevronRight } from "lucide-react";

export function PageHero({
  base,
  schoolName,
  eyebrow,
  title,
  subtitle,
  crumb,
}: {
  base: string;
  schoolName: string;
  eyebrow: string;
  title: string;
  subtitle?: string;
  crumb: string;
}) {
  return (
    <section className="relative overflow-hidden border-b">
      <div className="absolute inset-0 -z-10" style={{ background: "linear-gradient(150deg, rgb(var(--brand) / 0.16) 0%, rgb(var(--background)) 55%, rgb(var(--brand-500) / 0.12) 100%)" }} aria-hidden />
      <div className="pointer-events-none absolute inset-0 -z-10 sv-grid-bg opacity-40" aria-hidden />
      <div className="pointer-events-none absolute -right-24 -top-24 -z-10 h-72 w-72 rounded-full bg-[rgb(var(--brand) / 0.2)] blur-3xl" aria-hidden />
      <div className="sv-container py-14 sm:py-20">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <Link href={base} className="hover:text-[rgb(var(--brand))]">
            {schoolName}
          </Link>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          <span className="text-foreground">{crumb}</span>
        </nav>
        <p className="mt-6 text-xs font-bold uppercase tracking-[0.18em] text-[rgb(var(--brand))]">{eyebrow}</p>
        <h1 className="mt-2 max-w-3xl text-balance text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl">{title}</h1>
        {subtitle ? <p className="mt-4 max-w-2xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">{subtitle}</p> : null}
      </div>
    </section>
  );
}
