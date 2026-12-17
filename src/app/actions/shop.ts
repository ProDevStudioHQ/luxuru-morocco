"use server";

import { cookies } from "next/headers";
import { z } from "zod";
import { addToCart, setCoupon, setQuantity } from "@/lib/services/cart";
import { cartSnapshot, type CartSnapshot } from "@/lib/services/snapshot";
import { evaluateCoupon } from "@/lib/services/pricing";
import { toggleWishlist } from "@/lib/services/wishlist";
import { getCurrentUser } from "@/lib/auth/session";
import { CURRENCY_COOKIE, listCurrencies } from "@/lib/services/currency";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { rateLimit } from "@/lib/security/rate-limit";
import { ipKey } from "@/lib/security/request";

const loc = (l: string): Locale => (isLocale(l) ? l : "en");
type Result = { ok: true; cart: CartSnapshot; message?: string } | { ok: false; error: string; cart?: CartSnapshot };

async function guard(scope: string, limit = 60) {
  return rateLimit(await ipKey(scope), limit, 60_000).ok;
}

export async function getCartAction(locale: string): Promise<CartSnapshot> {
  return cartSnapshot(loc(locale));
}

export async function addToCartAction(locale: string, variantId: string, quantity: number): Promise<Result> {
  if (!(await guard("cart"))) return { ok: false, error: "rate_limited" };
  const parsed = z.object({ v: z.string().min(1).max(40), q: z.number().int().min(1).max(20) }).safeParse({ v: variantId, q: quantity });
  if (!parsed.success) return { ok: false, error: "invalid_qty" };
  const user = await getCurrentUser();
  const r = await addToCart(parsed.data.v, parsed.data.q, user?.id);
  if (!r.ok) return { ok: false, error: r.error, cart: await cartSnapshot(loc(locale)) };
  return { ok: true, cart: await cartSnapshot(loc(locale)) };
}

export async function updateQuantityAction(locale: string, itemId: string, quantity: number): Promise<Result> {
  if (!(await guard("cart"))) return { ok: false, error: "rate_limited" };
  const q = Math.max(0, Math.min(20, Math.floor(Number(quantity) || 0)));
  await setQuantity(itemId, q);
  return { ok: true, cart: await cartSnapshot(loc(locale)) };
}

export async function applyCouponAction(locale: string, code: string): Promise<Result> {
  if (!(await guard("coupon", 15))) return { ok: false, error: "rate_limited" };
  const clean = code.trim().toUpperCase().slice(0, 40);
  if (!clean) { await setCoupon(null); return { ok: true, cart: await cartSnapshot(loc(locale)) }; }
  const snap = await cartSnapshot(loc(locale));
  const d = await evaluateCoupon(clean, snap.subtotal);
  if (!d) return { ok: false, error: "invalid_code", cart: snap };
  await setCoupon(d.code);
  return { ok: true, cart: await cartSnapshot(loc(locale)) };
}

export async function toggleWishlistAction(productId: string): Promise<{ ok: boolean; inWishlist: boolean }> {
  if (!(await guard("wishlist"))) return { ok: false, inWishlist: false };
  const inWishlist = await toggleWishlist(String(productId).slice(0, 40));
  return { ok: true, inWishlist };
}

/** Display currency is independent from language and stored in its own cookie. */
export async function setCurrencyAction(code: string) {
  const all = await listCurrencies();
  const c = all.find((x) => x.code === code.toUpperCase());
  if (!c) return { ok: false };
  (await cookies()).set(CURRENCY_COOKIE, c.code, { path: "/", maxAge: 365 * 86400, sameSite: "lax" });
  return { ok: true };
}
