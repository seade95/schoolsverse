import fs from "node:fs";
import path from "node:path";
import { getBindings } from "@/db";

const DEV_SECRET = "schoolsverse-dev-signing-secret-change-in-production";

function signingSecret() {
  return process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || DEV_SECRET;
}

const enc = new TextEncoder();

async function hmacHex(message: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(signingSecret()), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Build a tenant-prefixed storage key: schools/{schoolId}/... */
export function schoolKey(schoolId: string, ...parts: string[]) {
  const clean = parts
    .join("/")
    .replace(/\\/g, "/")
    .split("/")
    .filter((p) => p && p !== "." && p !== "..")
    .map((p) => p.replace(/[^a-zA-Z0-9._-]/g, "_"))
    .join("/");
  return `schools/${schoolId}/${clean}`;
}

export function isTenantKey(schoolId: string, key: string) {
  return key.startsWith(`schools/${schoolId}/`) && !key.includes("..");
}

function localRoot() {
  return process.env.SCHOOLSVERSE_UPLOAD_DIR || path.join(process.cwd(), "data", "uploads");
}

function localPath(key: string) {
  const full = path.resolve(localRoot(), key);
  const root = path.resolve(localRoot());
  if (!full.startsWith(root + path.sep) && full !== root) throw new Error("Invalid storage key");
  return full;
}

export async function putObject(key: string, data: Uint8Array | ArrayBuffer, contentType: string): Promise<void> {
  const bindings = await getBindings();
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  if (bindings?.STORAGE) {
    await bindings.STORAGE.put(key, bytes, { httpMetadata: { contentType } });
    return;
  }
  const file = localPath(key);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, bytes);
}

export async function getObject(key: string): Promise<{ data: Uint8Array; contentType: string } | null> {
  const bindings = await getBindings();
  if (bindings?.STORAGE) {
    const obj = await bindings.STORAGE.get(key);
    if (!obj) return null;
    const buf = await obj.arrayBuffer();
    return { data: new Uint8Array(buf), contentType: obj.httpMetadata?.contentType ?? "application/octet-stream" };
  }
  try {
    const file = localPath(key);
    if (!fs.existsSync(file)) return null;
    const data = new Uint8Array(fs.readFileSync(file));
    const ext = path.extname(file).toLowerCase();
    const mime: Record<string, string> = {
      ".pdf": "application/pdf",
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".webp": "image/webp",
      ".svg": "image/svg+xml",
      ".txt": "text/plain",
      ".csv": "text/csv",
      ".json": "application/json",
      ".doc": "application/msword",
      ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    };
    return { data, contentType: mime[ext] ?? "application/octet-stream" };
  } catch {
    return null;
  }
}

export async function deleteObject(key: string): Promise<void> {
  const bindings = await getBindings();
  if (bindings?.STORAGE) {
    await bindings.STORAGE.delete(key);
    return;
  }
  try {
    fs.rmSync(localPath(key), { force: true });
  } catch {
    /* ignore */
  }
}

/** Create an HMAC-signed, time-limited download URL for a stored object. */
export async function signedUrl(key: string, expiresInSeconds = 900): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
  const sig = await hmacHex(`${key}:${exp}`);
  return `/api/files/${key.split("/").map(encodeURIComponent).join("/")}?exp=${exp}&sig=${sig}`;
}

export async function verifySignedKey(key: string, exp: string | null, sig: string | null): Promise<boolean> {
  if (!exp || !sig) return false;
  const expNum = Number(exp);
  if (!Number.isFinite(expNum) || expNum < Math.floor(Date.now() / 1000)) return false;
  const expected = await hmacHex(`${key}:${expNum}`);
  if (expected.length !== sig.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  return diff === 0;
}

export const UPLOAD_LIMITS = {
  image: { maxBytes: 2 * 1024 * 1024, types: ["image/png", "image/jpeg", "image/webp", "image/svg+xml"] },
  document: {
    maxBytes: 8 * 1024 * 1024,
    types: [
      "application/pdf",
      "image/png",
      "image/jpeg",
      "image/webp",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "text/plain",
    ],
  },
  media: { maxBytes: 15 * 1024 * 1024, types: ["audio/mpeg", "audio/mp4", "video/mp4", "video/webm"] },
} as const;

export function validateUpload(file: { type: string; size: number; name: string }, kind: keyof typeof UPLOAD_LIMITS): string | null {
  const rule = UPLOAD_LIMITS[kind];
  if (!file.size) return "The file is empty.";
  if (file.size > rule.maxBytes) return `File is too large. Maximum size is ${Math.round(rule.maxBytes / (1024 * 1024))} MB.`;
  if (!(rule.types as readonly string[]).includes(file.type)) return `Unsupported file type (${file.type || "unknown"}).`;
  if (file.name.includes("..")) return "Invalid file name.";
  return null;
}

export function safeExt(name: string, fallback = "bin") {
  const m = /\.([a-zA-Z0-9]{1,6})$/.exec(name);
  return m ? m[1].toLowerCase() : fallback;
}
