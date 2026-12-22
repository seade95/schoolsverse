"use client";

import * as React from "react";
import { Check, Palette, ShieldCheck, Sparkles } from "lucide-react";
import { ACCENT_PRESETS, DEFAULT_ACCENT, PALETTE } from "@/lib/design-tokens";
import { contrastForeground, contrastRatio, ensureContrastWithWhite, generateAccentScale, isValidHexColor, normalizeHex } from "@/lib/color";
import { tenantBrandStyle } from "@/lib/brand";
import { cn } from "@/lib/utils";

const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900] as const;

export function BrandPicker({
  initialPrimary,
  schoolName = "Your school",
  motto = "Knowledge, Character, Service",
  idPrefix = "brand",
}: {
  initialPrimary: string;
  initialSecondary?: string;
  initialAccent?: string;
  schoolName?: string;
  motto?: string;
  idPrefix?: string;
}) {
  const [raw, setRaw] = React.useState(() => normalizeHex(initialPrimary));
  const valid = isValidHexColor(raw);
  const accent = valid ? raw.toUpperCase() : DEFAULT_ACCENT;
  const scale = generateAccentScale(accent);
  const button = ensureContrastWithWhite(accent, 4.5);
  const autoDarkened = button !== accent;
  const ratio = contrastRatio(button, PALETTE.white);
  const activePreset = ACCENT_PRESETS.find((p) => p.color.toUpperCase() === accent);
  const previewStyle = tenantBrandStyle({ primaryColor: accent });

  const pickPreset = (color: string) => setRaw(color.toUpperCase());
  const onHex = (value: string) => setRaw(value.startsWith("#") || value === "" ? value.toUpperCase() : `#${value.toUpperCase()}`);

  return (
    <div className="space-y-5">
      <input type="hidden" name="primaryColor" value={accent} />
      <input type="hidden" name="secondaryColor" value={scale[900]} />
      <input type="hidden" name="accentColor" value={scale[500]} />

      <div>
        <p className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Palette className="h-4 w-4 text-[rgb(var(--brand))]" /> Accent presets
        </p>
        <p className="mt-1 text-xs text-ink-muted">Pick a starting green or choose your own colour. We generate a full 50–900 scale and keep white button text readable.</p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {ACCENT_PRESETS.map((p) => {
            const selected = activePreset?.id === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => pickPreset(p.color)}
                aria-pressed={selected}
                className={cn(
                  "flex items-center gap-2.5 rounded-control border px-3 py-2 text-left text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                  selected ? "border-primary bg-lightgreen-50 text-ink" : "border-border bg-white text-ink hover:bg-lightgreen-50",
                )}
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border" style={{ background: p.color }}>
                  {selected ? <Check className="h-3.5 w-3.5" style={{ color: contrastForeground(p.color) }} /> : null}
                </span>
                <span className="min-w-0">
                  <span className="block truncate">{p.name}</span>
                  <span className="block truncate text-[10px] font-normal text-ink-muted">{p.description}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-card border border-border bg-milk p-4">
        <div className="flex flex-wrap items-end gap-4">
          <div className="min-w-0 flex-1">
            <label htmlFor={`${idPrefix}-hex`} className="block text-xs font-semibold text-ink">
              Custom accent colour
            </label>
            <div className="mt-1.5 flex items-center gap-2 rounded-control border border-input bg-white p-1.5 shadow-sm focus-within:border-primary focus-within:ring-[3px] focus-within:ring-lightgreen-300">
              <input
                type="color"
                value={accent}
                onChange={(e) => onHex(e.target.value)}
                aria-label="Accent colour picker"
                className="h-8 w-10 cursor-pointer rounded-md border-0 bg-transparent p-0"
              />
              <input
                id={`${idPrefix}-hex`}
                value={raw}
                onChange={(e) => onHex(e.target.value)}
                spellCheck={false}
                autoComplete="off"
                aria-invalid={!valid}
                aria-describedby={`${idPrefix}-hex-help`}
                className="h-8 w-full bg-transparent px-1 font-mono text-sm uppercase text-ink outline-none"
                placeholder="#15803D"
              />
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-chip bg-lightgreen-100 px-3 py-1.5 text-xs font-bold text-green-900">
            <ShieldCheck className="h-3.5 w-3.5 text-green-700" /> {ratio.toFixed(1)}:1 AA
          </div>
        </div>
        <p id={`${idPrefix}-hex-help`} className={cn("mt-2 text-xs", valid ? "text-ink-muted" : "text-danger")}>
          {valid
            ? autoDarkened
              ? `Button colour auto-darkened from ${accent} to ${button} so white text passes WCAG AA (4.5:1).`
              : "White text on the button colour passes WCAG AA (4.5:1)."
            : "Enter a 6-digit hex colour like #15803D. Invalid values fall back to Schoolsverse green."}
        </p>
      </div>

      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">Generated scale</p>
        <div className="mt-2 grid grid-cols-5 gap-1.5 sm:grid-cols-10">
          {STEPS.map((step) => (
            <div key={step} className="overflow-hidden rounded-lg border border-border">
              <div className="flex h-10 items-center justify-center text-[10px] font-bold" style={{ background: scale[step], color: contrastForeground(scale[step]) }}>
                {step}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-media border border-border bg-milk" style={previewStyle} aria-label="Live brand preview">
        <div className="flex items-center justify-between gap-3 border-b border-border bg-white px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-brand text-xs font-extrabold text-brand-foreground">
              {schoolName.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "S"}
            </span>
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-extrabold text-ink">{schoolName}</p>
              <p className="truncate text-[11px] text-ink-muted">{motto}</p>
            </div>
          </div>
          <span className="hidden shrink-0 rounded-chip bg-lightgreen-100 px-2.5 py-1 text-[11px] font-bold text-green-900 sm:inline-flex">Admissions open</span>
        </div>
        <div className="relative overflow-hidden px-5 py-6 sm:px-7">
          <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-[rgb(var(--brand) / 0.18)] blur-2xl" aria-hidden />
          <div className="relative">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[rgb(var(--brand))]">Live preview</p>
            <h3 className="mt-1.5 max-w-md font-display text-xl font-extrabold leading-tight tracking-tight text-ink sm:text-2xl">
              A place where every child <span className="text-[rgb(var(--brand))]">discovers their potential</span>.
            </h3>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="inline-flex h-9 items-center gap-1.5 rounded-control bg-brand px-3.5 text-xs font-bold text-brand-foreground shadow-sm">
                <Sparkles className="h-3.5 w-3.5" /> Apply for admission
              </span>
              <span className="inline-flex h-9 items-center rounded-control border border-brand bg-white px-3.5 text-xs font-bold text-brand">Parent portal</span>
              <span className="inline-flex h-9 items-center rounded-control bg-lightgreen-100 px-3.5 text-xs font-bold text-green-900">Soft action</span>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-chip bg-lightgreen-300 px-2.5 py-1 text-[11px] font-bold text-green-900">Paid</span>
              <span className="inline-flex items-center gap-1.5 rounded-chip bg-warning-soft px-2.5 py-1 text-[11px] font-bold text-warning-ink">Pending</span>
              <span className="inline-flex items-center gap-1.5 rounded-chip bg-danger-soft px-2.5 py-1 text-[11px] font-bold text-danger">Overdue</span>
              <span className="rounded-chip border border-border bg-white px-2.5 py-1 text-[11px] font-bold text-ink">Neutral</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
