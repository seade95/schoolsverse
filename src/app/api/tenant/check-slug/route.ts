import { NextResponse } from "next/server";
import { checkSlugAvailability } from "@/lib/tenant";
import { normalizeSlug, validateSlug, SLUG_MIN, SLUG_MAX, RESERVED_SLUGS } from "@/lib/slug";
import { rateLimit } from "@/lib/kv";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const raw = url.searchParams.get("slug") ?? "";
  const schoolId = url.searchParams.get("schoolId") ?? undefined;
  const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for") ?? "anon";
  const rl = await rateLimit(`slugcheck:${ip}`, 120, 60);
  if (!rl.ok) return NextResponse.json({ available: false, reason: "Too many checks. Please slow down." }, { status: 429 });

  const slug = normalizeSlug(raw);
  if (!slug) return NextResponse.json({ available: false, reason: "Enter a school address.", slug });
  const invalid = validateSlug(slug);
  if (invalid) return NextResponse.json({ available: false, reason: invalid, slug });
  if (slug.length < SLUG_MIN || slug.length > SLUG_MAX || RESERVED_SLUGS.has(slug)) {
    return NextResponse.json({ available: false, reason: "This address is not allowed.", slug });
  }
  const res = await checkSlugAvailability(slug, schoolId);
  const root = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "schoolsverse.app";
  return NextResponse.json({ ...res, slug, host: `${slug}.${root}`, path: `/s/${slug}` }, { headers: { "Cache-Control": "no-store" } });
}
