import { cartLines, getCart } from "./cart";
import { evaluateCoupon } from "./pricing";
import { getDisplayCurrency, type CurrencyInfo } from "./currency";
import { env } from "@/lib/env";
import type { Locale } from "@/lib/i18n/config";

/** Currency context shipped to the browser: display conversion only (never used to charge). */
export type MoneyContext = { base: string; baseDecimals: number; code: string; decimals: number; rate: number; rateUpdatedAt: string | null };
export function moneyContext(c: CurrencyInfo, baseDecimals: number): MoneyContext {
  return { base: env.baseCurrency, baseDecimals, code: c.code, decimals: c.decimals, rate: c.rate ?? 1, rateUpdatedAt: c.rateUpdatedAt?.toISOString() ?? null };
}

export type CartSnapshot = {
  count: number;
  lines: { id: string; slug: string; name: string; variantTitle: string | null; options: Record<string, string>; imageUrl: string | null; imageAlt: string; unitPrice: number; lineTotal: number; quantity: number; maxQuantity: number; available: boolean }[];
  subtotal: number; discount: number; coupon: string | null; freeShipping: boolean;
};

/** All amounts in BASE minor units; the client converts for display only. */
export async function cartSnapshot(locale: Locale): Promise<CartSnapshot> {
  const cart = await getCart();
  const lines = cart && !cart.convertedOrderId ? cartLines(cart, locale) : [];
  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
  const d = cart?.couponCode ? await evaluateCoupon(cart.couponCode, subtotal) : null;
  return {
    count: lines.reduce((s, l) => s + l.quantity, 0),
    lines: lines.map(({ id, slug, name, variantTitle, options, imageUrl, imageAlt, unitPrice, lineTotal, quantity, maxQuantity, available }) => ({ id, slug, name, variantTitle, options, imageUrl, imageAlt, unitPrice, lineTotal, quantity, maxQuantity, available })),
    subtotal, discount: d?.amount ?? 0, coupon: d?.code ?? null, freeShipping: !!d?.freeShipping,
  };
}

export { getDisplayCurrency };
