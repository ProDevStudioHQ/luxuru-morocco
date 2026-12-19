"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { useShop } from "@/components/layout/ShopProvider";
import { lp } from "@/lib/i18n/config";
import type { ProductCard } from "@/lib/services/catalog";

/** Each "hour" tints the photo like a light source of that colour temperature (a visual preview, not a product option). */
const HOURS = [
  { k: 2200, key: "lightCandle", tint: "rgb(255 140 40 / 0.34)", dim: 0.55 },
  { k: 2700, key: "lightEvening", tint: "rgb(255 175 90 / 0.22)", dim: 0.25 },
  { k: 4000, key: "lightDay", tint: "rgb(200 220 255 / 0.10)", dim: 0 },
] as const;

export function LightPicker({ product }: { product: ProductCard }) {
  const { dict, add } = useShop();
  const { locale } = useShop();
  const [h, setH] = useState<(typeof HOURS)[number]>(HOURS[1]);
  const [busy, setBusy] = useState(false);
  const mood = dict.home[h.key];
  return (
    <div className="grid items-center gap-8 lg:grid-cols-[1.2fr_1fr] lg:gap-14">
      <figure className="relative">
        <div className="frame relative aspect-[var(--card-ratio)] rounded-[28px] bg-night-2">
          {product.image && <Image src={product.image.url} alt={product.image.alt} fill sizes="(min-width:1024px) 55vw, 100vw" className="object-cover" />}
          <div className="absolute inset-0 mix-blend-multiply transition-[background-color] duration-700" style={{ backgroundColor: h.tint }} aria-hidden />
          <div className="absolute inset-0 bg-night transition-opacity duration-700" style={{ opacity: h.dim }} aria-hidden />
        </div>
        <figcaption className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <span className="font-mono text-[0.8125rem] text-white/70" aria-live="polite">{product.name} · <span dir="ltr">{h.k}K</span> · {mood}</span>
          {product.quickAddVariantId ? (
            <button type="button" disabled={busy} className="btn-primary btn-sm" onClick={async () => { setBusy(true); await add(product.quickAddVariantId!, 1); setBusy(false); }}><Icon name="plus" size={14} />{dict.home.lightAdd}</button>
          ) : (
            <Link href={lp(locale, `/product/${product.slug}`)} className="btn-light btn-sm">{dict.catalog.viewPiece}</Link>
          )}
        </figcaption>
      </figure>
      <div>
        <p className="eyebrow text-glow">{dict.home.lightEyebrow}</p>
        <h2 id="light-title" className="h1 mt-3 text-balance text-white">{dict.home.lightTitleA} <span className="accent-word">{dict.home.lightTitleB}</span></h2>
        <p className="mt-4 max-w-md leading-relaxed text-white/70">{dict.home.lightBody}</p>
        <div className="mt-7 flex flex-wrap gap-2" role="radiogroup" aria-label={dict.home.lightEyebrow}>
          {HOURS.map((x) => (
            <button key={x.k} type="button" role="radio" aria-checked={h.k === x.k} onClick={() => setH(x)}
              className={`inline-flex h-11 items-center gap-2 rounded-full border px-4 text-sm transition-colors ${h.k === x.k ? "border-primary bg-primary text-on-primary" : "border-white/15 bg-white/5 text-white/80 hover:border-white/35"}`}>
              <span className="font-mono text-xs" dir="ltr">{x.k}K</span>{dict.home[x.key]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
