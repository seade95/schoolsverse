import { PALETTE, DEFAULT_ACCENT } from "@/lib/design-tokens";

export type RGB = { r: number; g: number; b: number };
export type HSL = { h: number; s: number; l: number };

export function isValidHexColor(v: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(v.trim());
}

export function normalizeHex(hex: string | null | undefined, fallback = DEFAULT_ACCENT): string {
  const v = String(hex ?? "").trim();
  return isValidHexColor(v) ? v.toUpperCase() : fallback;
}

export function hexToRgb(hex: string): RGB {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hexToRgb(DEFAULT_ACCENT);
  const n = parseInt(m[1], 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function rgbToHex({ r, g, b }: RGB): string {
  const to = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${to(r)}${to(g)}${to(b)}`.toUpperCase();
}

/** Hex -> "r g b" triplet for CSS variables. */
export function hexToRgbTriplet(hex: string): string {
  const { r, g, b } = hexToRgb(normalizeHex(hex));
  return `${r} ${g} ${b}`;
}

export function hexToHsl(hex: string): HSL {
  const { r: r8, g: g8, b: b8 } = hexToRgb(normalizeHex(hex));
  const r = r8 / 255;
  const g = g8 / 255;
  const b = b8 / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  return { h: h * 360, s: s * 100, l: l * 100 };
}

export function hslToHex({ h, s, l }: HSL): string {
  const hh = (((h % 360) + 360) % 360) / 360;
  const ss = Math.max(0, Math.min(100, s)) / 100;
  const ll = Math.max(0, Math.min(100, l)) / 100;
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  let r: number;
  let g: number;
  let b: number;
  if (ss === 0) {
    r = g = b = ll;
  } else {
    const q = ll < 0.5 ? ll * (1 + ss) : ll + ss - ll * ss;
    const p = 2 * ll - q;
    r = hue2rgb(p, q, hh + 1 / 3);
    g = hue2rgb(p, q, hh);
    b = hue2rgb(p, q, hh - 1 / 3);
  }
  return rgbToHex({ r: r * 255, g: g * 255, b: b * 255 });
}

export function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const light = Math.max(la, lb);
  const dark = Math.min(la, lb);
  return (light + 0.05) / (dark + 0.05);
}

/** Pick ink or white text for acceptable contrast on a hex background. */
export function contrastForeground(hex: string): string {
  return contrastRatio(hex, PALETTE.white) >= contrastRatio(hex, PALETTE.ink) ? PALETTE.white : PALETTE.ink;
}

/** Darken a colour until white text reaches the required WCAG contrast ratio (default 4.5). */
export function ensureContrastWithWhite(hex: string, min = 4.5): string {
  let color = normalizeHex(hex);
  const { h, s, l } = hexToHsl(color);
  let lightness = l;
  let guard = 0;
  while (contrastRatio(color, PALETTE.white) < min && lightness > 4 && guard < 100) {
    lightness -= 1.5;
    color = hslToHex({ h, s, l: lightness });
    guard++;
  }
  return color;
}

export type AccentScale = Record<50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900, string>;

/**
 * Generate a complete 50,900 accent scale from a single school colour.
 * Invalid values fall back to the Schoolsverse emerald. The 700 step is auto-darkened
 * until white button text passes WCAG AA (4.5:1).
 */
export function generateAccentScale(input: string | null | undefined): AccentScale {
  const base = normalizeHex(input, DEFAULT_ACCENT);
  const button = ensureContrastWithWhite(base, 4.5);
  const { h, s, l } = hexToHsl(button);
  const sat = Math.max(24, Math.min(96, s));
  const make = (lightness: number, satScale = 1) =>
    hslToHex({ h, s: Math.min(100, sat * satScale), l: Math.max(6, Math.min(97, lightness)) });
  return {
    50: make(Math.min(97, l + 68), 0.45),
    100: make(Math.min(93, l + 60), 0.55),
    200: make(Math.min(84, l + 48), 0.7),
    300: make(Math.min(74, l + 36), 0.82),
    400: make(Math.min(62, l + 24), 0.92),
    500: make(Math.min(52, l + 14), 0.97),
    600: make(Math.min(43, l + 6), 1),
    700: button,
    800: make(Math.max(13, l - 8), 1),
    900: make(Math.max(9, l - 16), 1),
  };
}

export function scaleToRgbTriplets(scale: AccentScale): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [step, hex] of Object.entries(scale)) out[`--brand-${step}`] = hexToRgbTriplet(hex);
  return out;
}
