"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef } from "react";
import { Icon } from "@/components/ui/Icon";
import { useShop } from "@/components/layout/ShopProvider";
import { lp, fmt } from "@/lib/i18n/config";
import { QuantityStepper } from "./QuantityStepper";

export function CartDrawer() {
  const { drawerOpen, setDrawerOpen, cart, dict, locale, price, update, money } = useShop();
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!drawerOpen) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawerOpen(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [drawerOpen, setDrawerOpen]);
  if (!drawerOpen) return null;
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="cart-title" className="fixed inset-0 z-[65]">
      <div className="absolute inset-0 bg-charcoal/40 animate-fade" onClick={() => setDrawerOpen(false)} />
      <aside className="absolute inset-y-0 end-0 flex w-full max-w-[440px] flex-col bg-ivory shadow-drawer animate-[fade_.4s_var(--ease-luxe)_both]">
        <div className="flex h-18 items-center justify-between border-b border-line px-6">
          <h2 id="cart-title" className="font-serif text-2xl">{dict.cart.title} <span className="text-base text-muted">{`(${cart.count})`}</span></h2>
          <button ref={closeRef} type="button" className="btn-icon -me-2.5" aria-label={dict.nav.close} onClick={() => setDrawerOpen(false)}><Icon name="close" /></button>
        </div>
        {cart.lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
            <Icon name="bag" size={36} className="text-muted" />
            <p className="font-serif text-2xl">{dict.cart.empty}</p>
            <Link href={lp(locale, "/shop")} className="btn-primary" onClick={() => setDrawerOpen(false)}>{dict.cart.continueShopping}</Link>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-line overflow-y-auto px-6">
              {cart.lines.map((l) => (
                <li key={l.id} className="flex gap-4 py-5">
                  <Link href={lp(locale, `/product/${l.slug}`)} className="frame aspect-[var(--card-ratio)] w-22 shrink-0" onClick={() => setDrawerOpen(false)}>
                    {l.imageUrl && <Image src={l.imageUrl} alt={l.imageAlt} fill sizes="88px" className="object-cover" />}
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-3">
                      <Link href={lp(locale, `/product/${l.slug}`)} className="font-serif text-lg leading-snug link-quiet" onClick={() => setDrawerOpen(false)}>{l.name}</Link>
                      <p className="shrink-0 text-sm">{price(l.lineTotal)}</p>
                    </div>
                    {l.variantTitle && <p className="mt-1 text-xs text-muted">{Object.entries(l.options).map(([k, v]) => `${k}: ${v}`).join(" · ") || l.variantTitle}</p>}
                    {!l.available && <p className="mt-1 text-xs text-danger">{dict.cart.stockLimited}</p>}
                    <div className="mt-auto flex items-center justify-between pt-3">
                      <QuantityStepper value={l.quantity} max={l.maxQuantity} onChange={(q) => update(l.id, q)} size="sm" />
                      <button type="button" className="text-xs text-muted underline underline-offset-4 hover:text-accent" onClick={() => update(l.id, 0)}>{dict.cart.remove}</button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="border-t border-line px-6 py-5">
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between"><dt>{dict.cart.subtotal}</dt><dd>{price(cart.subtotal)}</dd></div>
                {cart.discount > 0 && <div className="flex justify-between text-success"><dt>{`${dict.cart.discount} (${cart.coupon})`}</dt><dd>{`−${price(cart.discount)}`}</dd></div>}
                <div className="flex justify-between text-muted"><dt>{dict.cart.shipping} · {dict.cart.taxes}</dt><dd>{dict.cart.calculatedAtCheckout}</dd></div>
              </dl>
              {money.code !== money.base && <p className="mt-3 text-[0.6875rem] leading-relaxed text-muted">{fmt(dict.cart.displayCurrencyNote, { display: money.code })}</p>}
              <div className="mt-5 grid gap-2">
                <Link href={lp(locale, "/checkout")} className="btn-primary w-full" onClick={() => setDrawerOpen(false)}><Icon name="lock" size={14} />{dict.cart.checkout}</Link>
                <Link href={lp(locale, "/cart")} className="btn-outline w-full" onClick={() => setDrawerOpen(false)}>{dict.cart.viewBag}</Link>
              </div>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
