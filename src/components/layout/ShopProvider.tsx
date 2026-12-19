"use client";

import type { CountryOption } from "@/lib/countries";
import { createContext, useCallback, useContext, useMemo, useState, useTransition, type ReactNode } from "react";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import type { Locale } from "@/lib/i18n/config";
import { intlLocale } from "@/lib/i18n/config";
import type { CartSnapshot, MoneyContext } from "@/lib/services/snapshot";
import { convertMinor, formatMoney } from "@/lib/money";
import { addToCartAction, applyCouponAction, toggleWishlistAction, updateQuantityAction } from "@/app/actions/shop";
import { track } from "@/lib/analytics-client";

type Toast = { id: number; text: string; tone: "ok" | "error" };
type Ctx = {
  locale: Locale; dict: Dictionary; money: MoneyContext; cart: CartSnapshot;
  /** Localized country list computed on the server (avoids ICU differences between Node and browsers). */
  countries: CountryOption[]; countryName: (code: string) => string;
  drawerOpen: boolean; setDrawerOpen: (v: boolean) => void; busy: boolean;
  /** Format a BASE-currency minor amount in the visitor's display currency. */
  price: (baseMinor: number) => string;
  add: (variantId: string, qty?: number, opts?: { openDrawer?: boolean }) => Promise<boolean>;
  update: (itemId: string, qty: number) => Promise<void>;
  applyCoupon: (code: string) => Promise<boolean>;
  wishlist: Set<string>; toggleWish: (productId: string) => Promise<void>;
  toasts: Toast[]; notify: (text: string, tone?: Toast["tone"]) => void;
};

const ShopContext = createContext<Ctx | null>(null);
export const useShop = () => {
  const c = useContext(ShopContext);
  if (!c) throw new Error("useShop outside ShopProvider");
  return c;
};

export function ShopProvider({ children, locale, dict, money, initialCart, initialWishlist, countries }: { children: ReactNode; locale: Locale; dict: Dictionary; money: MoneyContext; initialCart: CartSnapshot; initialWishlist: string[]; countries: CountryOption[] }) {
  const [cart, setCart] = useState(initialCart);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [wishlist, setWishlist] = useState(() => new Set(initialWishlist));
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [busy, startTransition] = useTransition();

  const notify = useCallback((text: string, tone: Toast["tone"] = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  const price = useCallback(
    (baseMinor: number) => formatMoney(money.code === money.base ? baseMinor : convertMinor(baseMinor, money.rate, money.baseDecimals, money.decimals), money.code, intlLocale(locale), money.decimals),
    [money, locale],
  );

  const errorText = useCallback((e: string) => (e === "out_of_stock" ? dict.catalog.soldOut : e === "rate_limited" ? dict.common.tooManyRequests : e === "invalid_code" ? dict.cart.invalidCode : dict.common.errorGeneric), [dict]);

  const add = useCallback(async (variantId: string, qty = 1, opts: { openDrawer?: boolean } = { openDrawer: true }) => {
    const r = await addToCartAction(locale, variantId, qty);
    if (r.cart) setCart(r.cart);
    if (!r.ok) { notify(errorText(r.error), "error"); return false; }
    track("add_to_cart", { meta: { variantId, qty } });
    if (opts.openDrawer !== false) setDrawerOpen(true);
    return true;
  }, [locale, notify, errorText]);

  const update = useCallback(async (itemId: string, qty: number) => {
    if (qty <= 0) track("remove_from_cart", { itemId });
    startTransition(async () => {
      const r = await updateQuantityAction(locale, itemId, qty);
      if (r.ok) setCart(r.cart); else notify(errorText(r.error), "error");
    });
  }, [locale, notify, errorText]);

  const applyCoupon = useCallback(async (code: string) => {
    const r = await applyCouponAction(locale, code);
    if (r.cart) setCart(r.cart);
    if (!r.ok) { notify(errorText(r.error), "error"); return false; }
    return true;
  }, [locale, notify, errorText]);

  const toggleWish = useCallback(async (productId: string) => {
    const r = await toggleWishlistAction(productId);
    if (!r.ok) return notify(dict.common.errorGeneric, "error");
    setWishlist((s) => { const n = new Set(s); if (r.inWishlist) n.add(productId); else n.delete(productId); return n; });
  }, [notify, dict]);

  const countryName = useMemo(() => { const m = new Map(countries.map((c) => [c.code, c.name])); return (code: string) => m.get(code) ?? code; }, [countries]);
  const value = useMemo<Ctx>(() => ({ locale, dict, money, cart, countries, countryName, drawerOpen, setDrawerOpen, busy, price, add, update, applyCoupon, wishlist, toggleWish, toasts, notify }), [locale, dict, money, cart, countries, countryName, drawerOpen, busy, price, add, update, applyCoupon, wishlist, toggleWish, toasts, notify]);
  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export function Toasts() {
  const { toasts } = useShop();
  return (
    <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-24 z-[70] flex flex-col items-center gap-2 px-4">
      {toasts.map((t) => (
        <div key={t.id} className={`pointer-events-auto animate-rise rounded-xs px-5 py-3 text-sm shadow-lift ${t.tone === "error" ? "bg-danger text-white" : "bg-ink text-surface"}`}>{t.text}</div>
      ))}
    </div>
  );
}
