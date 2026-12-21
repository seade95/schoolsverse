import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { completePaymentByReference } from "@/lib/payments-server";

export const dynamic = "force-dynamic";

/** Local/mock checkout completion. Never enabled when a live payment provider is configured. */
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const reference = url.searchParams.get("reference") ?? "";
  const provider = process.env.NEXT_PUBLIC_PAYMENT_PROVIDER || (process.env.PAYSTACK_SECRET_KEY || process.env.FLUTTERWAVE_SECRET_KEY ? "live" : "mock");
  if (provider !== "mock") {
    return NextResponse.json({ error: "Mock payments are disabled." }, { status: 403 });
  }
  if (!reference) return NextResponse.json({ error: "Missing reference." }, { status: 400 });
  const db = await getDb();
  const res = await completePaymentByReference(db, reference, "mock");
  if (!res.ok || !res.slug) return NextResponse.redirect(new URL("/", url.origin));
  return NextResponse.redirect(new URL(`/s/${res.slug}/parent/fees?paid=1&ref=${encodeURIComponent(reference)}`, url.origin));
}
