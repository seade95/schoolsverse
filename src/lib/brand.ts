import type { CSSProperties } from "react";
import { contrastForeground, hexToRgbTriplet, isValidHexColor } from "@/lib/utils";

/** Convert #rrggbb to an HSL triplet string "H S% L%" (for CSS variables). */
export function hexToHslTriplet(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return "243 75% 59%";
  const int = parseInt(m[1], 16);
  const r = ((int >> 16) & 255) / 255;
  const g = ((int >> 8) & 255) / 255;
  const b = (int & 255) / 255;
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
  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

/** Convert an HSL triplet string back to a solid hex colour (best effort). */
export function hslTripletToHex(triplet: string): string {
  const m = /^([\d.]+)\s+([\d.]+)%\s+([\d.]+)%$/.exec(triplet.trim());
  if (!m) return "#4f46e5";
  const h = Number(m[1]) / 360;
  const s = Number(m[2]) / 100;
  const l = Number(m[3]) / 100;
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
  if (s === 0) {
    r = g = b = l;
  } else {
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }
  const to = (v: number) => Math.round(v * 255).toString(16).padStart(2, "0");
  return `#${to(r)}${to(g)}${to(b)}`;
}

export interface BrandSource {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
}

/** Inline CSS variables that theme every child component in a school's brand colours. */
export function tenantBrandStyle(school: BrandSource): CSSProperties {
  const primary = isValidHexColor(school.primaryColor) ? school.primaryColor : "#0f766e";
  const secondary = isValidHexColor(school.secondaryColor) ? school.secondaryColor : "#0369a1";
  const accent = isValidHexColor(school.accentColor) ? school.accentColor : "#f59e0b";
  const fg = contrastForeground(primary);
  const primaryHsl = hexToHslTriplet(primary);
  return {
    "--brand": primaryHsl,
    "--brand-2": hexToHslTriplet(secondary),
    "--tenant-accent": hexToHslTriplet(accent),
    "--brand-rgb": hexToRgbTriplet(primary),
    "--brand-hex": primary,
    "--brand-2-hex": secondary,
    "--tenant-accent-hex": accent,
    "--brand-foreground": fg === "#ffffff" ? "0 0% 100%" : "225 45% 8%",
    "--primary": primaryHsl,
    "--primary-foreground": fg === "#ffffff" ? "0 0% 100%" : "225 45% 8%",
    "--ring": primaryHsl,
  } as CSSProperties;
}

/** A CSS gradient string for hero banners in the school's colours. */
export function brandGradient(school: BrandSource, angle = 135) {
  const primary = isValidHexColor(school.primaryColor) ? school.primaryColor : "#0f766e";
  const secondary = isValidHexColor(school.secondaryColor) ? school.secondaryColor : "#0369a1";
  return `linear-gradient(${angle}deg, ${primary} 0%, ${secondary} 100%)`;
}
