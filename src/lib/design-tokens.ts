/**
 * Schoolsverse design tokens , single source of truth for every colour in the platform.
 * CSS mirrors these values in src/styles/tokens.css. Do not hard-code colours anywhere else.
 */

export const PALETTE = {
  white: "#FFFFFF",
  milk: "#FAF7EE",
  milkDeep: "#F1ECDD",
  green900: "#0B3D24",
  green800: "#11552F",
  green700: "#15803D",
  green600: "#16A34A",
  green500: "#22C55E",
  lightgreen300: "#BBF7D0",
  lightgreen100: "#DCFCE7",
  lightgreen50: "#F0FDF4",
  ink: "#0B1410",
  inkMuted: "#3F4A44",
  inkSubtle: "#6B756F",
  border: "#E3E0D3",
  danger: "#B42318",
  dangerSoft: "#FEE4E2",
  warning: "#B7791F",
  warningSoft: "#FDF3D7",
  warningInk: "#7A4E0A",
  info: "#0E7490",
  infoSoft: "#CFFAFE",
  neutral: "#9CA3AF",
} as const;

export type PaletteKey = keyof typeof PALETTE;

export const DEFAULT_ACCENT = PALETTE.green700;

/** Tenant accent presets. The chosen colour auto-generates a full 50,900 scale. */
export const ACCENT_PRESETS = [
  { id: "emerald", name: "Emerald", color: PALETTE.green700, description: "Schoolsverse default" },
  { id: "forest", name: "Forest", color: PALETTE.green800, description: "Deep and grounded" },
  { id: "mint", name: "Mint", color: "#34D399", description: "Fresh and bright" },
  { id: "olive", name: "Olive", color: "#6B7F1F", description: "Earthy and calm" },
  { id: "teal", name: "Teal-green", color: "#0F766E", description: "Cool and focused" },
  { id: "lime", name: "Lime-green", color: "#65A30D", description: "Energetic and lively" },
] as const;

export type AccentPreset = (typeof ACCENT_PRESETS)[number];

/** Colour pairs that must pass WCAG AA. `min` defaults to 4.5 for body text, 3 for UI/large. */
export const CONTRAST_PAIRS: { fg: PaletteKey; bg: PaletteKey; min: number; usage: string }[] = [
  { fg: "ink", bg: "white", min: 4.5, usage: "Body text on white surfaces" },
  { fg: "ink", bg: "milk", min: 4.5, usage: "Body text on page background" },
  { fg: "ink", bg: "lightgreen50", min: 4.5, usage: "Body text on light-green sections" },
  { fg: "ink", bg: "lightgreen100", min: 4.5, usage: "Body text on soft green surfaces" },
  { fg: "inkMuted", bg: "white", min: 4.5, usage: "Helper text on white" },
  { fg: "inkMuted", bg: "milk", min: 4.5, usage: "Helper text on milk" },
  { fg: "white", bg: "green700", min: 4.5, usage: "Primary button text" },
  { fg: "white", bg: "green600", min: 4.5, usage: "Primary button hover" },
  { fg: "white", bg: "green800", min: 4.5, usage: "Primary button active" },
  { fg: "white", bg: "green900", min: 4.5, usage: "Dark footer / CTA band" },
  { fg: "green900", bg: "lightgreen300", min: 4.5, usage: "Paid / present badge" },
  { fg: "green900", bg: "lightgreen100", min: 4.5, usage: "Soft button / icon tile" },
  { fg: "green700", bg: "white", min: 4.5, usage: "Links and accents on white" },
  { fg: "green700", bg: "milk", min: 4.5, usage: "Links on page background" },
  { fg: "danger", bg: "dangerSoft", min: 4.5, usage: "Overdue / absent badge" },
  { fg: "warningInk", bg: "warningSoft", min: 4.5, usage: "Pending badge" },
  { fg: "info", bg: "infoSoft", min: 4.5, usage: "Info badge" },
  { fg: "white", bg: "danger", min: 4.5, usage: "Destructive button" },
  { fg: "lightgreen300", bg: "green900", min: 4.5, usage: "Accent text on dark bands" },
];
