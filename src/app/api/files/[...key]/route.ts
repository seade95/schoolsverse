import { NextResponse, type NextRequest } from "next/server";
import { getObject, verifySignedKey } from "@/lib/storage";

export const dynamic = "force-dynamic";

/** Serve tenant-prefixed stored objects only with a valid, unexpired HMAC signature. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ key: string[] }> }) {
  const { key: parts } = await params;
  const key = parts.join("/");
  if (!key.startsWith("schools/") || key.includes("..")) {
    return NextResponse.json({ error: "Invalid key." }, { status: 400 });
  }
  const url = new URL(req.url);
  const valid = await verifySignedKey(key, url.searchParams.get("exp"), url.searchParams.get("sig"));
  if (!valid) {
    return NextResponse.json({ error: "This link is invalid or has expired." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  }
  const obj = await getObject(key);
  if (!obj) return NextResponse.json({ error: "File not found." }, { status: 404 });
  const name = key.split("/").pop() ?? "file";
  const inline = /^(image\/|application\/pdf|text\/plain)/.test(obj.contentType);
  return new Response(obj.data as unknown as BodyInit, {
    status: 200,
    headers: {
      "Content-Type": obj.contentType,
      "Content-Length": String(obj.data.byteLength),
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${name.replace(/[^a-zA-Z0-9._-]/g, "_")}"`,
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
