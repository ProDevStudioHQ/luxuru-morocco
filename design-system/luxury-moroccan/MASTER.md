# LUXURY MOROCCAN — Design system ("warm light in a dark room")

Source of truth for tokens: `src/app/globals.css` (`@theme` block + `html.dark` block).
Components use semantic class names (`bg-surface`, `text-ink`, `bg-primary`…), never raw hex.

## Palette

| Token | Light | Dark | Use |
|---|---|---|---|
| `primary` | #E9A23B amber | same | CTAs, active states — **dark text** on it (`text-on-primary` #1A1511, 8.4:1) |
| `primary-ink` | #7A4A12 | #E8B05A | Amber-family **text** on cream/espresso |
| `glow` | #F2B75A | same | Italic accent words and highlights on dark |
| `accent` | #9A3F1C rust | same | Secondary accent, wishlist, low stock (white text 6.8:1) |
| `night` | #15110D espresso | same | Dark sections: header pill, hero, showroom, light picker, CTA, footer |
| `ivory` | #EEE7DC cream | #15110D | Page background |
| `surface` | #F8F3EB paper | #1F1A15 | Cards |
| `ink` / `muted` | #1A1511 / #5B5047 | #F2ECE3 / #A89D8F | Text |
| `line` | #D9CFC0 | warm white 10% | Hairlines |

Sections alternate espresso and cream. The last word of key headings is set in amber italic (`.accent-word` on dark,
`.accent-word-ink` on cream; upright in Arabic).

## Type
- Headings: **Bodoni Moda** 400–600 + italic (`--font-display`). Body/UI: **Schibsted Grotesk**. Prices, dimensions,
  labels, counters: **IBM Plex Mono** (`font-mono`). Arabic: Noto Kufi Arabic + Noto Sans Arabic.

## Signature components
- **Header**: floating glass pill — italic serif wordmark, links (xl+), search/theme/account/wishlist, cream bag pill with amber count.
- **Hero** (`page.tsx`): full-bleed photo under the header, `.room-light` darkness with a pool of light that follows the cursor,
  faded italic wordmark, headline bottom-end, `HeroDimmer` (real range input → `--dim`, readout "72% · 2700K").
- **Promise**: live catalogue counts as huge Bodoni numerals with small askew mono notes.
- **ShowroomStory**: admin lifestyle gallery pinned + cross-faded while steps scroll; each step can link a real product.
- **Product card**: paper card, serif name + mono price, type · material, mono dimensions from the product record, outlined
  full-width "Add to bag". Home featured grid uses `.askew` (slight rotation, straightens on hover).
- **LightPicker**: preview a real product photo at 2200K / 2700K / 4000K (visual tint only).

## Radius, shadows, spacing
- Radius tokens 10 / 14 / 18 / 24px; cards use 24–32px.
- Shadows: `shadow-soft`, `shadow-lift`, `shadow-glow` (violet halo), `shadow-glow-cyan`.
- Container `container-lm` max 1400px, padding 16 / 24 / 40px. Sections 64–112px apart.

## Motion
Timings in `@theme`: `--ease-luxe` cubic-bezier(.22,1,.36,1), `--duration-fast` 180ms, `--duration-base` 320ms,
`--duration-slow` 700ms, `--stagger` 80ms. Only transform and opacity are animated.

| Effect | How |
|---|---|
| Hero words rise one by one | `.word-rise` + `--d` delay (page.tsx) |
| Scroll reveal / stagger | `<Reveal>` / `<Reveal stagger>` (`src/components/home/Reveal.tsx`) |
| Counters | `<Counter value locale />` (`src/components/ui/Counter.tsx`) |
| Spotlight, 3D tilt, magnetic CTA | classes `.spotlight`, `.tilt`, `.magnetic`; one listener in `src/components/ui/Effects.tsx` (desktop, fine pointer only) |
| Card lift + glow | `.lift` |
| Shine sweep | `.shine` (built into `btn-primary`, `btn-accent`, `btn-solid-light`) |
| Room light / dimmer | `.light-follow` + `.room-light`, `HeroDimmer.tsx` |
| Aurora, dot grid, grain | `.aurora`, `.bg-dots` / `.bg-dots-ink`, `.grain` |
| Parallax | `.parallax`, `.parallax-slow` (CSS scroll timelines, ≥1024px) |
| Marquee | `.marquee` + `.marquee-track` (pauses on hover) |
| Header hide/show + glass | `.site-header[data-hidden]` (Header.tsx) |
| Page transition | `src/app/[locale]/template.tsx` (`.page-enter`) |
| FAQ accordion | `.faq` (animated `::details-content` where supported) |
| Skeletons | `.skeleton`, `GridSkeleton`, `loading.tsx` for shop, search, product |
| Progress bar, back to top | `ScrollExtras.tsx` |

`prefers-reduced-motion` switches all of it off. Touch screens and widths under 768px get no tilt or lift jumps.

## Theme
- `ThemeToggle` (sun/moon) in the header. First visit follows the OS setting; an explicit choice is saved in `localStorage` (`lm-theme`).
- An inline script in `[locale]/layout.tsx` sets `html.dark` before paint (no flash). `dark:` variants are available.
- The admin has its own root layout and always stays light.

## Customising later
- **Colours:** edit the `@theme` values (light) and the `html.dark` block (dark) in `globals.css`. Keep text pairs at 4.5:1 or more.
- **Gradients:** `text-gradient*`, `btn-primary`, `aurora`, `border-gradient`, `bg-night-glow` in `globals.css`.
- **Speed:** change `--duration-*`, `--stagger`, and the aurora/marquee durations (18s / 22s / 45s).
- **Turn an effect off:** remove its class from the element, or delete `<Effects />` from the layout to drop all pointer effects.

## Not used, on purpose
Framer Motion, GSAP, Lenis, shadcn/ui, next-themes and lucide were **not** added. Everything above is CSS plus ~150 lines of
React, so there are no new dependencies and less JavaScript to download. Lenis-style scroll hijacking also hurts accessibility
and the sticky sections. Revisit if a future feature truly needs one of them.
