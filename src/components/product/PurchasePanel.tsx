"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { useShop } from "@/components/layout/ShopProvider";
import { QuantityStepper } from "@/components/cart/QuantityStepper";
import { fmt, lp } from "@/lib/i18n/config";
import { ShippingEstimator } from "./ShippingEstimator";

export type VariantDTO = { id: string; sku: string; title: string; options: Record<string, string>; price: number; stock: number; allowBackorder: boolean; isDefault: boolean };

export function PurchasePanel({ productId, variants, compareAtPrice, isQuoteOnly, whatsapp, productName, defaultCountry, lowStockThreshold }: {
  productId: string; variants: VariantDTO[]; compareAtPrice: number | null; isQuoteOnly: boolean; whatsapp: string | null; productName: string; defaultCountry?: string; lowStockThreshold: number;
}) {
  const { dict, locale, price, add, wishlist, toggleWish } = useShop();
  const router = useRouter();
  // Option axes come only from the variants that actually exist.
  const axes = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const v of variants) for (const [k, val] of Object.entries(v.options)) { const arr = m.get(k) ?? []; if (!arr.includes(val)) arr.push(val); m.set(k, arr); }
    return [...m.entries()].filter(([, vals]) => vals.length > 0);
  }, [variants]);
  const initial = variants.find((v) => v.isDefault) ?? variants[0];
  const [sel, setSel] = useState<Record<string, string>>(initial?.options ?? {});
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState<"add" | "buy" | null>(null);
  const variant = variants.find((v) => axes.every(([k]) => v.options[k] === sel[k])) ?? (axes.length ? null : initial);
  const max = variant ? (variant.allowBackorder ? 20 : Math.min(20, variant.stock)) : 0;
  const purchasable = !!variant && max > 0 && !isQuoteOnly;
  const inWish = wishlist.has(productId);

  const availabilityText = !variant ? dict.product.unavailableCombination
    : variant.stock > 0 ? (variant.stock <= lowStockThreshold ? fmt(dict.catalog.lowStock, { count: variant.stock }) : dict.catalog.inStock)
    : variant.allowBackorder ? dict.catalog.madeToOrder : dict.catalog.soldOut;

  const optionAvailable = (axis: string, value: string) => variants.some((v) => v.options[axis] === value && axes.every(([k]) => k === axis || !sel[k] || v.options[k] === sel[k]) && (v.stock > 0 || v.allowBackorder));

  const onAdd = async (buy: boolean) => {
    if (!variant) return;
    setBusy(buy ? "buy" : "add");
    const ok = await add(variant.id, qty, { openDrawer: !buy });
    setBusy(null);
    if (ok && buy) router.push(lp(locale, "/checkout"));
  };

  return (
    <div>
      {/* Text that changes is alone in its element: on a page translated by the browser, text beside other nodes would keep the old price. */}
      <p className="text-2xl" aria-live="polite">
        <span>{isQuoteOnly ? dict.common.priceOnRequest : variant ? price(variant.price) : "—"}</span>
        {!isQuoteOnly && compareAtPrice && variant && compareAtPrice > variant.price && <s className="ms-3 text-lg text-muted">{price(compareAtPrice)}</s>}
      </p>

      {axes.map(([axis, values]) => (
        <fieldset key={axis} className="mt-7">
          <legend className="mb-3 text-sm font-semibold">{axis}: <span className="font-normal normal-case tracking-normal text-muted">{sel[axis] ?? fmt(dict.product.selectOption, { name: axis })}</span></legend>
          <div className="flex flex-wrap gap-2">
            {values.map((val) => {
              const active = sel[axis] === val;
              const ok = optionAvailable(axis, val);
              return (
                <button key={val} type="button" aria-pressed={active} onClick={() => setSel((s) => ({ ...s, [axis]: val }))}
                  className={`min-h-11 rounded-xs border px-4 text-sm transition-colors ${active ? "border-ink bg-ink text-surface" : "border-line hover:border-charcoal"} ${ok ? "" : "text-muted line-through decoration-1"}`}>
                  {val}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}

      <p className={`mt-6 flex items-center gap-2 text-sm ${variant && variant.stock <= 0 && !variant.allowBackorder ? "text-danger" : "text-muted"}`}>
        <span className={`size-1.5 rounded-full ${variant && (variant.stock > 0) ? "bg-success" : variant?.allowBackorder ? "bg-gold" : "bg-danger"}`} aria-hidden />
        <span>{isQuoteOnly ? dict.catalog.madeToOrder : availabilityText}</span>
        {variant && <span className="ms-auto text-xs">{`${dict.product.sku}: ${variant.sku}`}</span>}
      </p>

      {!isQuoteOnly && (
        <div className="mt-6 flex flex-wrap gap-3">
          <QuantityStepper value={qty} max={Math.max(1, max)} onChange={setQty} />
          <button type="button" className="btn-primary flex-1" disabled={!purchasable || !!busy} onClick={() => onAdd(false)}>
            {busy === "add" ? dict.common.loading : dict.product.addToBag}
          </button>
          <button type="button" aria-pressed={inWish} aria-label={inWish ? dict.catalog.removeFromWishlist : dict.catalog.addToWishlist} onClick={() => toggleWish(productId)} className="btn-outline w-12 px-0">
            <Icon name="heart" size={18} className={inWish ? "fill-accent stroke-accent" : ""} />
          </button>
          <button type="button" className="btn-outline w-full" disabled={!purchasable || !!busy} onClick={() => onAdd(true)}>{busy === "buy" ? dict.common.loading : dict.product.buyNow}</button>
        </div>
      )}

      {isQuoteOnly && (
        <div className="mt-6 flex gap-3">
          <a href="#quote" className="btn-primary flex-1">{dict.product.requestQuote}</a>
          <button type="button" aria-pressed={inWish} aria-label={inWish ? dict.catalog.removeFromWishlist : dict.catalog.addToWishlist} onClick={() => toggleWish(productId)} className="btn-outline w-12 px-0"><Icon name="heart" size={18} className={inWish ? "fill-accent stroke-accent" : ""} /></button>
        </div>
      )}

      {whatsapp && (
        <a className="mt-5 inline-flex items-center gap-2 text-sm link" target="_blank" rel="noopener noreferrer"
          href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(fmt(dict.whatsapp.product, { name: productName, url: "" }))}`}
          onClick={(e) => { e.currentTarget.href = `https://wa.me/${whatsapp}?text=${encodeURIComponent(fmt(dict.whatsapp.product, { name: productName, url: window.location.href }))}`; }}>
          <Icon name="whatsapp" size={16} className="text-primary-ink" />{dict.product.enquireWhatsApp}
        </a>
      )}

      {!isQuoteOnly && variant && <ShippingEstimator variantId={variant.id} quantity={qty} defaultCountry={defaultCountry} />}
    </div>
  );
}
