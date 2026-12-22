import Link from "next/link";
import { Compass } from "lucide-react";
import { BRAND } from "@/config/brand";
import { Logo } from "@/components/logo";

export default function RootNotFound() {
  return (
    <main id="main" className="sv-mesh flex min-h-dvh flex-col items-center justify-center px-4 py-16">
      <div className="sv-card w-full max-w-lg p-8 text-center sm:p-10">
        <div className="flex justify-center">
          <Logo />
        </div>
        <div className="mx-auto mt-8 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Compass className="h-8 w-8" />
        </div>
        <p className="mt-5 text-6xl font-extrabold leading-none tracking-tight text-primary">404</p>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight">We couldn&rsquo;t find that school or page</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          The address may be incorrect, or the school may have changed its web address. If you followed an old link to a school, try searching for its new address or contact the school office.
        </p>
        <div className="mt-7 flex flex-col justify-center gap-2 sm:flex-row">
          <Link href="/" className="inline-flex h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground">
            Go to {BRAND.name}
          </Link>
          <Link href="/s/demo" className="inline-flex h-11 items-center justify-center rounded-xl border px-5 text-sm font-bold hover:bg-lightgreen-50">
            Visit the demo school
          </Link>
        </div>
      </div>
    </main>
  );
}
