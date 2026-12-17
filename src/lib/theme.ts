import type { ThemeSettings } from "@/lib/services/settings";

/** Only strict #rrggbb values ever reach the stylesheet (the value is written into a <style> tag). */
export const isHex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v);

/** Mix a colour towards black (amount < 0) or white (amount > 0), amount in [-1, 1]. */
export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => Math.round(amount < 0 ? c * (1 + amount) : c + (255 - c) * amount));
  return `#${ch.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

/** WCAG relative luminance, used to pick readable text on a custom colour. */
export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export const readableOn = (hex: string) => (luminance(hex) > 0.4 ? "#1a1511" : "#ffffff");

/**
 * CSS overriding the design tokens with the colours chosen in the dashboard (Settings key "theme").
 * Brand colours apply in both themes; page background / surface / text only in light mode (dark mode keeps its palette).
 */
export function themeCss(t: ThemeSettings): string {
  const all: string[] = [];
  const light: string[] = [];
  const dark: string[] = [];
  if (isHex(t.primary)) {
    all.push(`--color-primary:${t.primary}`, `--color-primary-deep:${shade(t.primary, -0.12)}`, `--color-glow:${shade(t.primary, 0.15)}`, `--color-cyan:${shade(t.primary, 0.1)}`, `--color-on-primary:${readableOn(t.primary)}`);
    light.push(`--color-primary-ink:${shade(t.primary, -0.5)}`, `--color-ring:${shade(t.primary, -0.3)}`);
    // Dark mode has its own (lighter) accent-text colour; derive it from the chosen colour too.
    dark.push(`--color-primary-ink:${shade(t.primary, 0.3)}`, `--color-ring:${shade(t.primary, 0.3)}`);
  }
  if (isHex(t.accent)) all.push(`--color-accent:${t.accent}`, `--color-accent-deep:${shade(t.accent, -0.2)}`);
  if (isHex(t.night)) all.push(`--color-night:${t.night}`, `--color-night-2:${shade(t.night, 0.06)}`, `--color-charcoal:${t.night}`);
  if (isHex(t.background)) light.push(`--color-ivory:${t.background}`, `--color-sand:${shade(t.background, -0.04)}`, `--color-sand-deep:${shade(t.background, -0.09)}`);
  if (isHex(t.surface)) light.push(`--color-surface:${t.surface}`, `--color-tint:${shade(t.surface, -0.02)}`);
  if (isHex(t.ink)) light.push(`--color-ink:${t.ink}`);
  let css = "";
  if (all.length) css += `:root{${all.join(";")}}`;
  if (light.length) css += `html:not(.dark){${light.join(";")}}`;
  // ":root" doubles the specificity so this wins over the stylesheet's own html.dark rule, whatever the load order.
  if (dark.length) css += `html.dark:root{${dark.join(";")}}`;
  return css;
}
