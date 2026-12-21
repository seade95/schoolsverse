import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { payments } from "@/db/schema";
import { eq } from "drizzle-orm";
import { verifyPaystackTransaction, verifyFlutterwaveTransaction } from "@/lib/payments";
import { completePaymentByReference } from "@/lib/payments-server";

export const dynamic = "force-dynamic";

/**
 * Payment gateway return URL. Paystack appends ?reference=..., Flutterwave appends ?tx_ref=...&transaction_id=...
 * We always verify server-side before marking a payment successful.
 */
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const reference = url.searchParams.get("reference") || url.searchParams.get("tx_ref") || "";
  const txId = url.searchParams.get("transaction_id") || "";
  const db = await getDb();
  if (!reference) return NextResponse.redirect(new URL("/", url.origin));
  const payment = (await db.select().from(payments).where(eq(payments.reference, reference)).limit(1))[0];
  if (!payment) return NextResponse.redirect(new URL("/", url.origin));

  let verified = payment.status === "success";
  let providerRef = "";
  if (!verified && payment.method === "paystack") {
    const v = await verifyPaystackTransaction(reference);
    verified = v.ok;
    providerRef = reference;
  } else if (!verified && payment.method === "flutterwave" && txId) {
    const v = await verifyFlutterwaveTransaction(txId);
    verified = v.ok && (!v.reference || v.reference === reference);
    providerRef = txId;
  }
  if (verified) await completePaymentByReference(db, reference, providerRef || undefined);

  // Find the school slug to send the parent back to their fees page.
  const { schools } = await import("@/db/schema");
  const slug = (await db.select({ slug: schools.slug }).from(schools).where(eq(schools.id, payment.schoolId)).limit(1))[0]?.slug;
  const dest = slug ? `/s/${slug}/parent/fees?${verified ? "paid=1" : "failed=1"}&ref=${encodeURIComponent(reference)}` : "/";
  return NextResponse.redirect(new URL(dest, url.origin));
}
