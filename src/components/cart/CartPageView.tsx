"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { useShop } from "@/components/layout/ShopProvider";
import { QuantityStepper } from "./QuantityStepper";
import { Icon } from "@/components/ui/Icon";
import { fmt, lp, type Locale } from "@/lib/i18n/config";

export function CartPageView({ locale }: { locale: Locale }) {
  const { cart, dict, price, update, applyCoupon, money } = useShop();
  const [code, setCode] = useState(cart.coupon ?? "");
  const [applying, setApplying] = useState(false);
  if (!cart.lines.length) {
    return (
      <div className="container-narrow flex flex-col items-center py-32 text-center">
        <h1 className="h1">{dict.cart.title}</h1>
        <p className="mt-4 text-muted">{dict.cart.empty}</p>
        <Link href={lp(locale, "/shop")} className="btn-primary mt-10">{dict.cart.continueShopping}</Link>
      </div>
    );
  }
  return (
    <div className="container-lm py-14 sm:py-20">
      <h1 className="h1">{dict.cart.title}</h1>
      <div className="mt-12 grid gap-14 lg:grid-cols-12">
        <ul className="divide-y divide-line border-y border-line lg:col-span-8">
          {cart.lines.map((l) => (
            <li key={l.id} className="grid grid-cols-[96px_1fr] gap-5 py-7 sm:grid-cols-[128px_1fr]">
              <Link href={lp(locale, `/product/${l.slug}`)} className="frame aspect-[var(--card-ratio)]">{l.imageUrl && <Image src={l.imageUrl} alt={l.imageAlt} fill sizes="128px" className="object-cover" />}</Link>
              <div className="flex flex-col">
                <div className="flex justify-between gap-4">
                  <div>
                    <Link href={lp(locale, `/product/${l.slug}`)} className="font-serif text-2xl link-quiet">{l.name}</Link>
                    {Object.keys(l.options).length > 0 && <p className="mt-1 text-sm text-muted">{Object.entries(l.options).map(([k, v]) => `${k}: ${v}`).join(" · ")}</p>}
                    <p className="mt-1 text-sm text-muted">{price(l.unitPrice)}</p>
                    {!l.available && <p className="mt-1 text-sm text-danger">{dict.cart.stockLimited}</p>}
                  </div>
                  <p className="shrink-0">{price(l.lineTotal)}</p>
                </div>
                <div className="mt-auto flex items-center gap-6 pt-4">
                  <QuantityStepper value={l.quantity} max={Math.max(l.quantity, l.maxQuantity)} onChange={(q) => update(l.id, q)} />
                  <button type="button" onClick={() => update(l.id, 0)} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-accent"><Icon name="trash" size={15} />{dict.cart.remove}</button>
                </div>
              </div>
            </li>
          ))}
        </ul>
        <aside className="lg:col-span-4">
          <div className="card p-7 lg:sticky lg:top-28">
            <h2 className="font-serif text-2xl">{dict.checkout.summary}</h2>
            <form className="mt-6 flex gap-2" onSubmit={async (e) => { e.preventDefault(); setApplying(true); await applyCoupon(code); setApplying(false); }}>
              <label className="flex-1"><span className="sr-only">{dict.cart.promoCode}</span><input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder={dict.cart.promoCode} className="input min-h-11" maxLength={40} /></label>
              <button className="btn-outline btn-sm min-h-11" disabled={applying}>{dict.cart.apply}</button>
            </form>
            {cart.coupon && <p className="mt-2 text-xs text-success">{dict.cart.codeApplied}: {cart.coupon}</p>}
            <dl className="mt-6 space-y-3 text-sm">
              <div className="flex justify-between"><dt>{dict.cart.subtotal}</dt><dd>{price(cart.subtotal)}</dd></div>
              {cart.discount > 0 && <div className="flex justify-between text-success"><dt>{dict.cart.discount}</dt><dd>{`−${price(cart.discount)}`}</dd></div>}
              <div className="flex justify-between text-muted"><dt>{dict.cart.shipping}</dt><dd>{cart.freeShipping ? dict.checkout.free : dict.cart.calculatedAtCheckout}</dd></div>
              <div className="flex justify-between text-muted"><dt>{dict.cart.taxes}</dt><dd>{dict.cart.calculatedAtCheckout}</dd></div>
              <div className="flex justify-between border-t border-line pt-4 text-base"><dt>{dict.cart.total}</dt><dd>{price(cart.subtotal - cart.discount)}</dd></div>
            </dl>
            {money.code !== money.base && <p className="mt-4 text-xs leading-relaxed text-muted">{fmt(dict.cart.displayCurrencyNote, { display: money.code })}</p>}
            <Link href={lp(locale, "/checkout")} className="btn-primary mt-6 w-full"><Icon name="lock" size={14} />{dict.cart.checkout}</Link>
            <Link href={lp(locale, "/shop")} className="mt-4 block text-center text-sm link">{dict.cart.continueShopping}</Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
