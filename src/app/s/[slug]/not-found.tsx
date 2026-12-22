"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Compass } from "lucide-react";

export default function TenantNotFound() {
  const params = useParams<{ slug?: string }>();
  const slug = typeof params?.slug === "string" ? params.slug : "";
  const base = slug ? `/s/${slug}` : "/";
  return (
    <main id="main" className="sv-mesh flex min-h-[70vh] items-center justify-center px-4 py-16">
      <div className="sv-card w-full max-w-lg p-8 text-center sm:p-10">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[rgb(var(--brand) / 0.12)] text-[rgb(var(--brand))]">
          <Compass className="h-8 w-8" />
        </div>
        <p className="mt-5 text-6xl font-extrabold leading-none tracking-tight text-[rgb(var(--brand))]">404</p>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight">This page has wandered off</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          The page you are looking for does not exist, may have been moved, or is only available to signed-in members of the school.
        </p>
        <div className="mt-7 flex flex-col justify-center gap-2 sm:flex-row">
          <Link href={base} className="inline-flex h-11 items-center justify-center rounded-xl bg-[rgb(var(--brand))] px-5 text-sm font-bold text-[rgb(var(--brand-foreground))]">
            Back to school homepage
          </Link>
          <Link href={`${base}/login`} className="inline-flex h-11 items-center justify-center rounded-xl border px-5 text-sm font-bold hover:bg-lightgreen-50">
            Portal login
          </Link>
        </div>
      </div>
    </main>
  );
}