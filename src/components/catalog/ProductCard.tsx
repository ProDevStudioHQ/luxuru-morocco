"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { useShop } from "@/components/layout/ShopProvider";
import { lp, fmt } from "@/lib/i18n/config";
import type { ProductCard as Card } from "@/lib/services/catalog";

export function ProductCard({ product: p, priority = false, sizes = "(min-width:1024px) 33vw, (min-width:640px) 50vw, 50vw" }: { product: Card; priority?: boolean; sizes?: string }) {
  const { dict, locale, price, add, wishlist, toggleWish } = useShop();
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const inWish = wishlist.has(p.id);
  const href = lp(locale, `/product/${p.slug}`);
  const badges: { label: string; cls: string }[] = [];
  if (p.isLimitedEdition && p.editionSize) badges.push({ label: dict.catalog.badgeLimited, cls: "badge-dark" });
  else if (p.isExclusive) badges.push({ label: dict.catalog.badgeExclusive, cls: "badge-dark" });
  if (p.isNew) badges.push({ label: dict.catalog.badgeNew, cls: "badge" });
  if (p.isBestSeller) badges.push({ label: dict.catalog.badgeBestSeller, cls: "badge" });
  if (p.isQuoteOnly) badges.push({ label: dict.catalog.badgeCustom, cls: "badge" });
  // The demo label is never dropped by the 2-badge limit: it goes first.
  if (p.isDemo) badges.unshift({ label: dict.common.demo, cls: "badge-accent" });

  const availability =
    p.availability === "sold_out" ? dict.catalog.soldOut
    : p.availability === "made_to_order" ? dict.catalog.madeToOrder
    : p.availability === "low_stock" ? fmt(dict.catalog.lowStock, { count: p.stock })
    : dict.catalog.inStock;

  const quickAdd = async () => {
    if (!p.quickAddVariantId) return;
    setAdding(true);
    const ok = await add(p.quickAddVariantId, 1);
    setAdding(false);
    if (ok) { setAdded(true); setTimeout(() => setAdded(false), 2000); }
  };

  const stockTone =
    p.availability === "sold_out" ? "text-danger bg-danger" : p.availability === "low_stock" ? "text-accent bg-accent" : p.availability === "made_to_order" ? "text-sky bg-sky" : "text-success bg-success";

  const kind = p.type === "TABLE" ? dict.catalog.kindTable : p.type === "ART" ? dict.catalog.kindArt : "";
  const meta = [kind, p.material].filter(Boolean).join(" · ");
  const cta = "flex h-10 w-full items-center justify-center gap-1.5 rounded-full border border-ink/70 px-2 text-[0.8125rem] font-semibold sm:h-11 sm:gap-2 sm:text-sm transition-colors hover:border-ink hover:bg-ink hover:text-surface disabled:opacity-60";

  return (
    <article className="group relative flex h-full flex-col rounded-[20px] bg-surface p-2 sm:rounded-[24px] sm:p-2.5 shadow-soft transition-shadow duration-500 hover:shadow-lift sm:p-3">
      <div className="frame zoom-on-hover aspect-[var(--card-ratio)] rounded-[14px] bg-sand sm:rounded-[18px]">
        <Link href={href} aria-label={p.name} className="absolute inset-0">
          {p.image && <Image src={p.image.url} alt={p.image.alt} fill sizes={sizes} priority={priority} className={`object-cover transition-opacity duration-700 ${p.hoverImage ? "group-hover:opacity-0" : ""}`} />}
          {p.hoverImage && <Image src={p.hoverImage.url} alt="" fill sizes={sizes} className="object-cover opacity-0 transition-opacity duration-700 group-hover:opacity-100" />}
        </Link>
        {badges.length > 0 && (
          <div className="pointer-events-none absolute start-2.5 top-2.5 flex flex-col items-start gap-1.5">
            {badges.slice(0, 2).map((b, i) => <span key={b.label} className={`${b.cls} ${i ? "max-sm:hidden" : ""}`}>{b.label}</span>)}
          </div>
        )}
        <button type="button" onClick={() => toggleWish(p.id)} aria-pressed={inWish} aria-label={inWish ? dict.catalog.removeFromWishlist : dict.catalog.addToWishlist}
          className={`absolute end-2 top-2 flex size-9 items-center sm:end-2.5 sm:top-2.5 sm:size-10 justify-center rounded-full shadow-soft transition-[transform,background-color,color] hover:scale-105 ${inWish ? "bg-accent text-white" : "bg-surface/90 text-accent backdrop-blur-sm hover:bg-surface"}`}>
          <Icon name="heart" size={18} className={inWish ? "fill-white" : ""} />
        </button>
      </div>
      <div className="flex flex-1 flex-col px-1 pb-1 pt-3 sm:px-1.5 sm:pt-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h3 className="min-w-0 font-serif text-[1.0625rem] leading-tight sm:text-[1.375rem] lg:text-[1.5rem]"><Link href={href} className="underline-offset-4 hover:underline">{p.name}</Link></h3>
          <p className="shrink-0 font-mono text-[0.8125rem] text-ink sm:text-[0.875rem]">
            {p.isQuoteOnly ? <span className="text-muted">{dict.common.priceOnRequest}</span> : (
              <>
                {p.hasPriceRange && <span className="text-muted">{dict.common.from} </span>}
                {price(p.price)}
                {p.compareAtPrice && p.compareAtPrice > p.price && <s className="ms-1.5 text-muted">{price(p.compareAtPrice)}</s>}
              </>
            )}
          </p>
        </div>
        <p className="mt-1 line-clamp-1 text-[0.8125rem] text-muted">{meta || p.shortDescription}</p>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 font-mono text-[0.75rem] text-muted">
          {p.dims ? <span dir="ltr">{p.dims}</span> : <span />}
          <span className={`inline-flex items-center gap-1.5 ${stockTone.split(" ")[0]}`}><span className={`size-1.5 rounded-full ${stockTone.split(" ")[1]}`} aria-hidden />{availability}</span>
        </div>
        <div className="mt-auto pt-3 sm:pt-4">
          {p.quickAddVariantId ? (
            <button type="button" onClick={quickAdd} disabled={adding} aria-label={`${added ? dict.catalog.added : dict.product.addToBag}: ${p.name}`} className={`${cta} ${added ? "border-success bg-success text-white" : ""}`}>
              {added ? <span key="added" className="inline-flex items-center gap-2"><Icon name="check" size={16} />{dict.catalog.added}</span> : <span key="add">{dict.product.addToBag}</span>}
            </button>
          ) : (
            <Link href={href} className={cta}>{p.isQuoteOnly ? dict.product.requestQuote : dict.catalog.viewPiece}<Icon name="arrowRight" size={15} className="flip-rtl" /></Link>
          )}
        </div>
      </div>
    </article>
  );
}

export function ProductGrid({ products, priorityCount = 0, cols = "lg:grid-cols-3" }: { products: Card[]; priorityCount?: number; cols?: string }) {
  return (
    <ul className={`grid grid-cols-2 gap-3 sm:gap-5 ${cols}`}>
      {products.map((p, i) => <li key={p.id}><ProductCard product={p} priority={i < priorityCount} /></li>)}
    </ul>
  );
}
