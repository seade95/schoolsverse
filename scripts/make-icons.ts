/**
 * Generates PNG app icons (192, 512, maskable 512) and favicon.svg without external tools.
 * A tiny hand-rolled PNG encoder draws the brand gradient + graduation-cap glyph.
 * Usage: pnpm tsx scripts/make-icons.ts
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const outDir = path.join(process.cwd(), "public", "icons");
fs.mkdirSync(outDir, { recursive: true });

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

function drawIcon(size: number, maskable: boolean) {
  const pad = maskable ? 0.22 : 0.0; // extra safe zone for maskable icons
  return png(size, (x, y) => {
    const u = (x + 0.5) / size, v = (y + 0.5) / size;
    // gradient background (indigo → violet → teal)
    const t = Math.min(1, (u * 0.55 + v * 0.45));
    let r = Math.round(79 + (15 - 79) * Math.max(0, t - 0.5) * 2);
    let g = Math.round(70 + (118 - 70) * Math.max(0, t - 0.5) * 2);
    let b = Math.round(229 + (110 - 229) * Math.max(0, t - 0.5) * 2);
    if (t < 0.5) {
      const k = t * 2;
      r = Math.round(49 + (79 - 49) * k);
      g = Math.round(46 + (70 - 46) * k);
      b = Math.round(129 + (229 - 129) * k);
    }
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
    if (inPoly(gu, gv, [[0.5, 0.27], [0.84, 0.41], [0.5, 0.55], [0.16, 0.41]])) return [255, 255, 255, 255];
    // cap base: U-shaped band
    const outer = inPoly(gu, gv, [[0.27, 0.47], [0.5, 0.58], [0.73, 0.47], [0.73, 0.67], [0.5, 0.78], [0.27, 0.67]]);
    const inner = inPoly(gu, gv, [[0.34, 0.515], [0.5, 0.59], [0.66, 0.515], [0.66, 0.635], [0.5, 0.71], [0.34, 0.635]]);
    if (outer && !inner) return [255, 255, 255, 255];
    // tassel
    if (seg(gu, gv, 0.84, 0.41, 0.84, 0.62) < 0.02 || Math.hypot(gu - 0.84, gv - 0.64) < 0.038) return [253, 224, 71, 255];
    return [r, g, b, 255];
  });
}

fs.writeFileSync(path.join(outDir, "icon-192.png"), drawIcon(192, false));
fs.writeFileSync(path.join(outDir, "icon-512.png"), drawIcon(512, false));
fs.writeFileSync(path.join(outDir, "icon-maskable-512.png"), drawIcon(512, true));
fs.writeFileSync(path.join(outDir, "icon-180.png"), drawIcon(180, true));

const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#312e81"/><stop offset="0.55" stop-color="#4f46e5"/><stop offset="1" stop-color="#0f766e"/></linearGradient></defs>
  <rect width="64" height="64" rx="14" fill="url(#g)"/>
  <path d="M32 17 52 25 32 33 12 25Z" fill="#fff"/>
  <path d="M19 30v7c0 5 6 8 13 8s13-3 13-8v-7l-13 5Z" fill="#fff"/>
  <path d="M52 25v11" stroke="#fde047" stroke-width="3" stroke-linecap="round"/>
  <circle cx="52" cy="39" r="2.6" fill="#fde047"/>
</svg>`;
fs.writeFileSync(path.join(process.cwd(), "public", "favicon.svg"), favicon);

// Default Open Graph image (inline SVG rendered by browsers; also usable as og:image fallback)
const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1e1b4b"/><stop offset="0.5" stop-color="#4f46e5"/><stop offset="1" stop-color="#0f766e"/></linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <circle cx="1050" cy="110" r="190" fill="#f59e0b" opacity="0.28"/>
  <circle cx="130" cy="560" r="220" fill="#a78bfa" opacity="0.25"/>
  <g transform="translate(90 90)">
    <rect width="76" height="76" rx="18" fill="rgba(255,255,255,0.16)"/>
    <path d="M38 18 62 28 38 38 14 28Z" fill="#fff"/>
    <path d="M23 34v9c0 6 7 10 15 10s15-4 15-10v-9l-15 6Z" fill="#fff"/>
  </g>
  <text x="90" y="300" font-family="Segoe UI, Arial, sans-serif" font-size="76" font-weight="800" fill="#fff">Schoolsverse</text>
  <text x="90" y="365" font-family="Segoe UI, Arial, sans-serif" font-size="32" fill="rgba(255,255,255,0.85)">Run your entire school in one beautiful universe</text>
  <text x="90" y="440" font-family="Segoe UI, Arial, sans-serif" font-size="24" fill="rgba(255,255,255,0.75)">Admissions · Attendance · Results · Fees · CBT · Parent portal</text>
  <text x="90" y="560" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="700" fill="#fde047">schoolsverse.app</text>
</svg>`;
fs.writeFileSync(path.join(process.cwd(), "public", "og-image.svg"), og);
console.log("✔ icons, favicon and og-image generated in public/");
