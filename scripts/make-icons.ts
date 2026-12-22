/**
 * Generates PNG app icons (192, 512, maskable 192/512, apple 180), favicon.svg and og-image.svg
 * from the Schoolsverse design tokens without external tools.
 * A tiny hand-rolled PNG encoder draws the brand green + graduation-cap glyph.
 * Usage: pnpm tsx scripts/make-icons.ts
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { PALETTE } from "../src/lib/design-tokens";

const outDir = path.join(process.cwd(), "public", "icons");
fs.mkdirSync(outDir, { recursive: true });

function hexTuple(hex: string): [number, number, number] {
  const n = parseInt(hex.replace(/^#/, ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function crc32(buf: Buffer) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type: string, data: Buffer) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function png(size: number, pixel: (x: number, y: number) => [number, number, number, number]): Buffer {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixel(x, y);
      const o = rowStart + 1 + x * 4;
      raw[o] = r;
      raw[o + 1] = g;
      raw[o + 2] = b;
      raw[o + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

/** Signed distance from point to segment. */
function seg(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const vx = bx - ax, vy = by - ay, wx = px - ax, wy = py - ay;
  const t = Math.max(0, Math.min(1, (wx * vx + wy * vy) / (vx * vx + vy * vy)));
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

function inPoly(x: number, y: number, pts: [number, number][]) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

const BG_START = hexTuple(PALETTE.green800);
const BG_END = hexTuple(PALETTE.green700);
const CAP = hexTuple(PALETTE.white);
const BASE = hexTuple(PALETTE.lightgreen100);
const TASSEL = hexTuple(PALETTE.lightgreen300);

function drawIcon(size: number, maskable: boolean) {
  const pad = maskable ? 0.22 : 0.0; // extra safe zone for maskable icons
  return png(size, (x, y) => {
    const u = (x + 0.5) / size, v = (y + 0.5) / size;
    // subtle green gradient background (green-800 -> green-700)
    const t = Math.min(1, u * 0.55 + v * 0.45);
    const r = Math.round(BG_START[0] + (BG_END[0] - BG_START[0]) * t);
    const g = Math.round(BG_START[1] + (BG_END[1] - BG_START[1]) * t);
    const b = Math.round(BG_START[2] + (BG_END[2] - BG_START[2]) * t);
    // rounded corners for non-maskable
    if (!maskable) {
      const rad = 0.2;
      const dx = Math.max(rad - u, 0, u - (1 - rad));
      const dy = Math.max(rad - v, 0, v - (1 - rad));
      if (Math.hypot(dx, dy) > rad) return [0, 0, 0, 0];
    }
    // glyph coordinates normalised to [0,1] with padding
    const s = (v2: number) => (v2 - 0.5) * (1 - 2 * pad) + 0.5;
    const gu = s(u), gv = s(v);
    // graduation cap: top diamond
    if (inPoly(gu, gv, [[0.5, 0.27], [0.84, 0.41], [0.5, 0.55], [0.16, 0.41]])) return [...CAP, 255] as [number, number, number, number];
    // cap base: U-shaped band
    const outer = inPoly(gu, gv, [[0.27, 0.47], [0.5, 0.58], [0.73, 0.47], [0.73, 0.67], [0.5, 0.78], [0.27, 0.67]]);
    const inner = inPoly(gu, gv, [[0.34, 0.515], [0.5, 0.59], [0.66, 0.515], [0.66, 0.635], [0.5, 0.71], [0.34, 0.635]]);
    if (outer && !inner) return [...BASE, 255] as [number, number, number, number];
    // tassel
    if (seg(gu, gv, 0.84, 0.41, 0.84, 0.62) < 0.02 || Math.hypot(gu - 0.84, gv - 0.64) < 0.038) return [...TASSEL, 255] as [number, number, number, number];
    return [r, g, b, 255];
  });
}

fs.writeFileSync(path.join(outDir, "icon-192.png"), drawIcon(192, false));
fs.writeFileSync(path.join(outDir, "icon-512.png"), drawIcon(512, false));
fs.writeFileSync(path.join(outDir, "icon-maskable-512.png"), drawIcon(512, true));
fs.writeFileSync(path.join(outDir, "icon-maskable-192.png"), drawIcon(192, true));
fs.writeFileSync(path.join(outDir, "icon-180.png"), drawIcon(180, false));

const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="${PALETTE.green700}"/>
  <path d="M32 16 53 25 32 34 11 25Z" fill="${PALETTE.white}"/>
  <path d="M19 30v8c0 5 6 8 13 8s13-3 13-8v-8l-13 5Z" fill="${PALETTE.lightgreen100}"/>
  <path d="M53 25v11" stroke="${PALETTE.lightgreen300}" stroke-width="3" stroke-linecap="round"/>
  <circle cx="53" cy="39" r="2.6" fill="${PALETTE.lightgreen300}"/>
</svg>`;
fs.writeFileSync(path.join(process.cwd(), "public", "favicon.svg"), favicon);

const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="${PALETTE.green900}"/>
  <circle cx="1050" cy="110" r="220" fill="${PALETTE.lightgreen300}" opacity="0.18"/>
  <circle cx="130" cy="590" r="260" fill="${PALETTE.green700}" opacity="0.55"/>
  <g transform="translate(90 86)">
    <rect width="84" height="84" rx="20" fill="${PALETTE.green700}"/>
    <path d="M42 20 68 31 42 42 16 31Z" fill="${PALETTE.white}"/>
    <path d="M26 38v10c0 6 7 10 16 10s16-4 16-10V38l-16 6Z" fill="${PALETTE.lightgreen100}"/>
    <path d="M68 31v12" stroke="${PALETTE.lightgreen300}" stroke-width="3" stroke-linecap="round"/>
    <circle cx="68" cy="46" r="3" fill="${PALETTE.lightgreen300}"/>
  </g>
  <text x="90" y="270" font-family="Segoe UI, Arial, sans-serif" font-size="78" font-weight="800" fill="${PALETTE.white}">Schoolsverse</text>
  <text x="90" y="338" font-family="Segoe UI, Arial, sans-serif" font-size="34" fill="${PALETTE.lightgreen100}">Run your entire school in one beautiful universe</text>
  <text x="90" y="410" font-family="Segoe UI, Arial, sans-serif" font-size="24" fill="${PALETTE.lightgreen300}">Admissions · Attendance · Results · Fees · CBT · Parent portal</text>
  <rect x="90" y="470" width="290" height="58" rx="14" fill="${PALETTE.green700}"/>
  <text x="235" y="506" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="700" fill="${PALETTE.white}">schoolsverse.app</text>
</svg>`;
fs.writeFileSync(path.join(process.cwd(), "public", "og-image.svg"), og);
console.log("✔ icons, favicon and og-image generated in public/");
