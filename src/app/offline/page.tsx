import type { Metadata } from "next";
import Link from "next/link";
import { WifiOff } from "lucide-react";

export const metadata: Metadata = { title: "You are offline" };

export default function OfflinePage() {
  return (
    <main id="main" className="sv-mesh flex min-h-dvh items-center justify-center px-4 py-16">
      <div className="sv-card w-full max-w-md p-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[rgb(var(--brand) / 0.12)] text-[rgb(var(--brand))]">
          <WifiOff className="h-7 w-7" />
        </div>
        <h1 className="mt-5 text-2xl font-extrabold tracking-tight">You&rsquo;re offline</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Schoolsverse needs an internet connection to load live school data. Check your connection and try again — pages you visited earlier may still be available.
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <Link href="/" className="inline-flex h-11 items-center justify-center rounded-xl bg-[rgb(var(--brand))] px-5 text-sm font-semibold text-white">
            Try again
          </Link>
          <Link href="/offline" className="inline-flex h-11 items-center justify-center rounded-xl border px-5 text-sm font-semibold">
            Stay on this page
          </Link>
        </div>
      </div>
    </main>
  );
}
