import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/providers";
import { Footer } from "@/components/marketing/sections";
import { BRAND } from "@/config/brand";

export function LegalShell({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur-xl">
        <div className="sv-container flex h-16 items-center justify-between">
          <Logo />
          <div className="flex items-center gap-2">
            <Link href="/" className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
              <ArrowLeft className="h-4 w-4" /> Back to home
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main id="main" className="flex-1 py-14 sm:py-20">
        <div className="sv-container max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-wider text-[hsl(var(--brand))]">{BRAND.name} Legal</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">Last updated: {updated}</p>
          <div className="sv-prose mt-10">{children}</div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
