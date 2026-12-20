export type PaymentProvider = "mock" | "paystack" | "flutterwave";

export interface InitPaymentInput {
  provider: PaymentProvider;
  amount: number; // in major units (naira)
  email: string;
  reference: string;
  callbackUrl: string;
  metadata?: Record<string, unknown>;
}

export interface InitPaymentResult {
  ok: boolean;
  provider: PaymentProvider;
  authorizationUrl?: string;
  error?: string;
}

export function defaultProvider(): PaymentProvider {
  const p = process.env.NEXT_PUBLIC_PAYMENT_PROVIDER;
  if (p === "paystack" || p === "flutterwave" || p === "mock") return p;
  if (process.env.PAYSTACK_SECRET_KEY) return "paystack";
  if (process.env.FLUTTERWAVE_SECRET_KEY) return "flutterwave";
  return "mock";
}

export async function initPayment(input: InitPaymentInput): Promise<InitPaymentResult> {
  if (input.provider === "mock") {
    const url = new URL(input.callbackUrl, "http://localhost");
    url.searchParams.set("reference", input.reference);
    url.searchParams.set("mock", "1");
    return { ok: true, provider: "mock", authorizationUrl: `${url.pathname}${url.search}` };
  }
  if (input.provider === "paystack") {
    const key = process.env.PAYSTACK_SECRET_KEY;
    if (!key) return { ok: false, provider: "paystack", error: "Paystack is not configured." };
    try {
      const res = await fetch("https://api.paystack.co/transaction/initialize", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          email: input.email,
          amount: Math.round(input.amount * 100),
          reference: input.reference,
          callback_url: input.callbackUrl,
          currency: "NGN",
          metadata: input.metadata ?? {},
        }),
      });
      const data = (await res.json()) as { status?: boolean; message?: string; data?: { authorization_url?: string } };
      if (!res.ok || !data.status || !data.data?.authorization_url) return { ok: false, provider: "paystack", error: data.message ?? "Unable to start Paystack checkout." };
      return { ok: true, provider: "paystack", authorizationUrl: data.data.authorization_url };
    } catch {
      return { ok: false, provider: "paystack", error: "Could not reach Paystack." };
    }
  }
  if (input.provider === "flutterwave") {
    const key = process.env.FLUTTERWAVE_SECRET_KEY;
    if (!key) return { ok: false, provider: "flutterwave", error: "Flutterwave is not configured." };
    try {
      const res = await fetch("https://api.flutterwave.com/v3/payments", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          tx_ref: input.reference,
          amount: input.amount,
          currency: "NGN",
          redirect_url: input.callbackUrl,
          customer: { email: input.email },
          meta: input.metadata ?? {},
          customizations: { title: "School fees payment" },
        }),
      });
      const data = (await res.json()) as { status?: string; message?: string; data?: { link?: string } };
      if (!res.ok || data.status !== "success" || !data.data?.link) return { ok: false, provider: "flutterwave", error: data.message ?? "Unable to start Flutterwave checkout." };
      return { ok: true, provider: "flutterwave", authorizationUrl: data.data.link };
    } catch {
      return { ok: false, provider: "flutterwave", error: "Could not reach Flutterwave." };
    }
  }
  return { ok: false, provider: input.provider, error: "Unsupported payment provider." };
}

/* --------------------------- Webhook verification --------------------------- */

function toHex(buf: ArrayBuffer) {
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

function constantTimeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Paystack signs the raw request body with HMAC-SHA512 using the secret key. */
export async function verifyPaystackSignature(rawBody: string, signature: string | null): Promise<boolean> {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret || !signature) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-512" }, false, ["sign"]);
  const mac = toHex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(rawBody)));
  return constantTimeEqual(mac, signature.toLowerCase());
}

/** Flutterwave sends a static `verif-hash` header equal to the configured webhook hash. */
export function verifyFlutterwaveSignature(signature: string | null): boolean {
  const hash = process.env.FLUTTERWAVE_WEBHOOK_HASH;
  if (!hash || !signature) return false;
  return constantTimeEqual(hash, signature);
}

export async function verifyPaystackTransaction(reference: string): Promise<{ ok: boolean; amount?: number; status?: string }> {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) return { ok: false };
  try {
    const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, { headers: { Authorization: `Bearer ${key}` } });
    const data = (await res.json()) as { status?: boolean; data?: { status?: string; amount?: number } };
    if (!res.ok || !data.status || data.data?.status !== "success") return { ok: false, status: data.data?.status };
    return { ok: true, amount: (data.data.amount ?? 0) / 100, status: "success" };
  } catch {
    return { ok: false };
  }
}

export async function verifyFlutterwaveTransaction(transactionId: string | number): Promise<{ ok: boolean; amount?: number; status?: string; reference?: string }> {
  const key = process.env.FLUTTERWAVE_SECRET_KEY;
  if (!key) return { ok: false };
  try {
    const res = await fetch(`https://api.flutterwave.com/v3/transactions/${encodeURIComponent(String(transactionId))}/verify`, { headers: { Authorization: `Bearer ${key}` } });
    const data = (await res.json()) as { status?: string; data?: { status?: string; amount?: number; tx_ref?: string } };
    if (!res.ok || data.status !== "success" || data.data?.status !== "successful") return { ok: false, status: data.data?.status };
    return { ok: true, amount: data.data.amount ?? 0, status: "successful", reference: data.data.tx_ref };
  } catch {
    return { ok: false };
  }
}
