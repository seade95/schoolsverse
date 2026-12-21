import { NextResponse, type NextRequest } from "next/server";
import { getTenantContext, resolveTenantSlugFromHost, type TenantContext } from "@/lib/tenant";

/**
 * Resolve the tenant for an API route handler.
 * Order: `?slug=` → `/s/{slug}` in the Referer → custom domain / subdomain on the Host header.
 */
export async function resolveApiTenant(req: NextRequest): Promise<TenantContext | null> {
  const url = new URL(req.url);
  let slug = (url.searchParams.get("slug") ?? "").trim();
  if (!slug) {
    const referer = req.headers.get("referer") ?? "";
    if (referer) {
      try {
        const ref = new URL(referer);
        const m = /^\/s\/([^/]+)/.exec(ref.pathname);
        if (m) slug = decodeURIComponent(m[1]);
        else if (ref.host !== url.host) {
          const fromRefHost = await resolveTenantSlugFromHost(ref.host);
          if (fromRefHost) slug = fromRefHost;
        }
      } catch {
        /* ignore malformed referer */
      }
    }
  }
  if (!slug) {
    const fromHost = await resolveTenantSlugFromHost(req.headers.get("host") ?? url.host);
    if (fromHost) slug = fromHost;
  }
  if (!slug) return null;
  return getTenantContext(slug);
}

export function apiError(status: number, error: string, extra?: Record<string, unknown>): NextResponse {
  return NextResponse.json({ ok: false, error, ...(extra ?? {}) }, { status, headers: { "Cache-Control": "no-store" } });
}

export function safeFilename(input: string): string {
  return input.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "download";
}

export function pdfResponse(bytes: Uint8Array, filename: string, disposition: "inline" | "attachment" = "inline"): Response {
  return new Response(bytes as unknown as BodyInit, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${disposition}; filename="${safeFilename(filename)}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
