import type { CSSProperties } from "react";
import { ACCENT_PRESETS, DEFAULT_ACCENT, PALETTE } from "@/lib/design-tokens";
import {
  contrastForeground,
  ensureContrastWithWhite,
  generateAccentScale,
  hexToHsl,
  hexToRgbTriplet,
  isValidHexColor,
  normalizeHex,
  scaleToRgbTriplets,
} from "@/lib/color";

export { ACCENT_PRESETS };

/** Convert #rrggbb to an HSL triplet string "H S% L%" (kept for backwards compatibility). */
export function hexToHslTriplet(hex: string): string {
  const { h, s, l } = hexToHsl(isValidHexColor(hex) ? hex : DEFAULT_ACCENT);
  return `${Math.round(h)} ${Math.round(s)}% ${Math.round(l)}%`;
}

export interface BrandSource {
  primaryColor: string;
  secondaryColor?: string;
  accentColor?: string;
}

/** The resolved accent for a school , invalid values fall back to Schoolsverse green. */
export function resolveAccent(input: string | null | undefined): string {
  return normalizeHex(input, DEFAULT_ACCENT);
}

/**
 * Inline CSS variables that theme every child component in a school's accent colour.
 * The accent auto-generates a full 50,900 scale and is auto-darkened until white button
 * text passes WCAG AA (4.5:1).
 */
export function tenantBrandStyle(school: BrandSource): CSSProperties {
  const accent = resolveAccent(school.primaryColor);
  const scale = generateAccentScale(accent);
  const button = ensureContrastWithWhite(accent, 4.5);
  const buttonTriplet = hexToRgbTriplet(button);
  const fg = contrastForeground(button) === PALETTE.white ? hexToRgbTriplet(PALETTE.white) : hexToRgbTriplet(PALETTE.ink);
  return {
    ...scaleToRgbTriplets(scale),
    "--brand": buttonTriplet,
    "--brand-rgb": buttonTriplet,
    "--brand-hex": button,
    "--brand-foreground": fg,
    "--primary": buttonTriplet,
    "--primary-foreground": fg,
    "--ring": buttonTriplet,
  } as CSSProperties;
}

/** A CSS gradient string for hero banners in the school's colours. */
export function brandGradient(school: BrandSource, angle = 135) {
  const accent = resolveAccent(school.primaryColor);
  const scale = generateAccentScale(accent);
  return `linear-gradient(${angle}deg, ${scale[900]} 0%, ${scale[700]} 55%, ${scale[500]} 100%)`;
}

export { isValidHexColor };
