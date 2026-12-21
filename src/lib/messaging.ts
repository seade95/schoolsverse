import { getBindings, type AppDb } from "@/db";
import { notifications } from "@/db/schema";
import { BRAND } from "@/config/brand";

/* ----------------------------- Email ----------------------------- */

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
}

export interface DeliveryResult {
  ok: boolean;
  provider: string;
  id?: string;
  error?: string;
}

export async function sendEmail(msg: EmailMessage): Promise<DeliveryResult> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.info(`[email:mock] to=${msg.to} subject=${msg.subject}`);
    return { ok: true, provider: "mock" };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM ?? `${BRAND.name} <no-reply@${BRAND.domain}>`,
        to: [msg.to],
        subject: msg.subject,
        html: msg.html,
        text: msg.text,
        ...(msg.replyTo ? { reply_to: msg.replyTo } : {}),
      }),
    });
    if (!res.ok) return { ok: false, provider: "resend", error: `Resend responded ${res.status}` };
    const data = (await res.json()) as { id?: string };
    return { ok: true, provider: "resend", id: data.id };
  } catch (err) {
    return { ok: false, provider: "resend", error: err instanceof Error ? err.message : "Network error" };
  }
}

export function emailLayout(title: string, bodyHtml: string, cta?: { label: string; url: string }) {
  return `<!doctype html><html><body style="margin:0;background:#f4f5fb;font-family:Segoe UI,Arial,sans-serif;color:#111827">
  <div style="max-width:560px;margin:0 auto;padding:32px 16px">
    <div style="font-weight:700;font-size:18px;color:#4f46e5;margin-bottom:16px">${BRAND.name}</div>
    <div style="background:#fff;border-radius:16px;padding:28px;border:1px solid #e5e7eb">
      <h1 style="font-size:20px;margin:0 0 12px">${escapeHtml(title)}</h1>
      <div style="font-size:15px;line-height:1.6;color:#374151">${bodyHtml}</div>
      ${
        cta
          ? `<div style="margin-top:24px"><a href="${cta.url}" style="display:inline-block;background:#4f46e5;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:600">${escapeHtml(cta.label)}</a></div>`
          : ""
      }
    </div>
    <p style="font-size:12px;color:#6b7280;margin-top:16px">You are receiving this transactional email from ${BRAND.name}.</p>
  </div></body></html>`;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
}

/* ------------------------------ SMS ------------------------------ */

export async function sendSms(to: string, body: string): Promise<DeliveryResult> {
  const termiiKey = process.env.TERMII_API_KEY;
  const atUser = process.env.AFRICASTALKING_USERNAME;
  const atKey = process.env.AFRICASTALKING_API_KEY;
  if (termiiKey) {
    try {
      const res = await fetch("https://api.ng.termii.com/api/sms/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: normalizeNgPhone(to),
          from: process.env.TERMII_SENDER_ID ?? "Schoolsverse",
          sms: body,
          type: "plain",
          channel: "generic",
          api_key: termiiKey,
        }),
      });
      if (!res.ok) return { ok: false, provider: "termii", error: `Termii responded ${res.status}` };
      return { ok: true, provider: "termii" };
    } catch (err) {
      return { ok: false, provider: "termii", error: err instanceof Error ? err.message : "Network error" };
    }
  }
  if (atUser && atKey) {
    try {
      const params = new URLSearchParams({ username: atUser, to: normalizeNgPhone(to), message: body, from: process.env.TERMII_SENDER_ID ?? "Schoolsverse" });
      const res = await fetch("https://api.africastalking.com/version1/messaging", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", apiKey: atKey, Accept: "application/json" },
        body: params.toString(),
      });
      if (!res.ok) return { ok: false, provider: "africastalking", error: `Africa's Talking responded ${res.status}` };
      return { ok: true, provider: "africastalking" };
    } catch (err) {
      return { ok: false, provider: "africastalking", error: err instanceof Error ? err.message : "Network error" };
    }
  }
  console.info(`[sms:mock] to=${to} body=${body.slice(0, 120)}`);
  return { ok: true, provider: "mock" };
}

function normalizeNgPhone(phone: string) {
  const digits = phone.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) return digits;
  if (digits.startsWith("0")) return `+234${digits.slice(1)}`;
  if (digits.startsWith("234")) return `+${digits}`;
  return digits;
}

/* ------------------------- In-app notifications ------------------------- */

export interface NotifyInput {
  schoolId: string | null;
  userId: string;
  title: string;
  body?: string;
  type?: string;
  link?: string;
}

export interface NotificationJob extends NotifyInput {
  channel?: "in_app" | "email" | "sms" | "all";
  email?: string;
  phone?: string;
}

/** Create an in-app notification (and optionally email). Queues via Cloudflare Queue when bound. */
export async function notify(db: AppDb, input: NotificationJob): Promise<void> {
  const bindings = await getBindings();
  if (bindings?.NOTIFY_QUEUE) {
    try {
      await bindings.NOTIFY_QUEUE.send({ kind: "notify", ...input });
      return;
    } catch (err) {
      console.error("[notify] queue send failed, delivering inline", err);
    }
  }
  await deliverNotification(db, input);
}

export async function deliverNotification(db: AppDb, input: NotificationJob): Promise<void> {
  await db.insert(notifications).values({
    schoolId: input.schoolId,
    userId: input.userId,
    title: input.title,
    body: input.body ?? "",
    type: input.type ?? "info",
    link: input.link ?? null,
  });
  if ((input.channel === "email" || input.channel === "all") && input.email) {
    await sendEmail({ to: input.email, subject: input.title, html: emailLayout(input.title, `<p>${escapeHtml(input.body ?? "")}</p>`, input.link ? { label: "Open portal", url: absoluteUrl(input.link) } : undefined) });
  }
  if ((input.channel === "sms" || input.channel === "all") && input.phone) {
    await sendSms(input.phone, `${input.title}: ${input.body ?? ""}`.slice(0, 300));
  }
}

export function absoluteUrl(path: string) {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  return path.startsWith("http") ? path : `${base}${path.startsWith("/") ? "" : "/"}${path}`;
}
