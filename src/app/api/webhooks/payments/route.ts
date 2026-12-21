import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { payments } from "@/db/schema";
import { eq } from "drizzle-orm";
import { verifyFlutterwaveSignature, verifyPaystackSignature } from "@/lib/payments";
import { completePaymentByReference, recordWebhookEvent } from "@/lib/payments-server";

export const dynamic = "force-dynamic";

/** Paystack webhook: verifies x-paystack-signature (HMAC-SHA512 of raw body). */
export async function POST(req: NextRequest) {
  const raw = await req.text();
  const db = await getDb();

  // Flutterwave uses a static verif-hash header; Paystack uses x-paystack-signature.
  const flutterHash = req.headers.get("verif-hash");
  if (flutterHash) {
    if (!verifyFlutterwaveSignature(flutterHash)) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    let payload: any;
    try {
      payload = JSON.parse(raw);
    } catch {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }
    const evt = String(payload?.event ?? "charge");
    const eventId = `${evt}:${payload?.data?.id ?? payload?.data?.tx_ref ?? crypto.randomUUID()}`;
    const fresh = await recordWebhookEvent(db, "flutterwave", eventId, payload);
    if (!fresh) return NextResponse.json({ ok: true, duplicate: true });
    const status = String(payload?.data?.status ?? "").toLowerCase();
    const reference = String(payload?.data?.tx_ref ?? payload?.tx_ref ?? "");
    if (status === "successful" && reference) {
      const payment = (await db.select().from(payments).where(eq(payments.reference, reference)).limit(1))[0];
      if (payment && payment.status === "pending") {
        const expected = payment.amount;
        const paid = Number(payload?.data?.amount ?? 0);
        if (Math.round(paid) >= expected) await completePaymentByReference(db, reference, String(payload?.data?.id ?? ""));
      }
    }
    return NextResponse.json({ ok: true });
  }

  const sig = req.headers.get("x-paystack-signature");
  if (!(await verifyPaystackSignature(raw, sig))) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  let payload: any;
  try {
    payload = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const eventId = `${payload?.event ?? "charge"}:${payload?.data?.id ?? payload?.data?.reference ?? crypto.randomUUID()}`;
  const fresh = await recordWebhookEvent(db, "paystack", eventId, payload);
  if (!fresh) return NextResponse.json({ ok: true, duplicate: true });
  if (payload?.event === "charge.success" && payload?.data?.status === "success") {
    const reference = String(payload.data.reference ?? "");
    const payment = (await db.select().from(payments).where(eq(payments.reference, reference)).limit(1))[0];
    if (payment && payment.status === "pending" && Math.round(Number(payload.data.amount ?? 0) / 100) >= payment.amount) {
      await completePaymentByReference(db, reference, String(payload.data.id ?? ""));
    }
  }
  return NextResponse.json({ ok: true });
}
