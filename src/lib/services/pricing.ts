import type { Discount, Coupon } from "@prisma/client";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import type { CartLine } from "./cart";
import { quoteShipping, type ShippingOption, type ShippingQuote } from "./shipping/engine";
import { calculateTaxes, type TaxResult } from "./tax/engine";

export type DiscountResult = { code: string; type: Discount["type"]; amount: number; freeShipping: boolean } | null;

/** Pure discount computation (unit-tested). */
export function computeDiscount(d: Pick<Discount, "type" | "value" | "minSubtotal">, subtotal: number): { amount: number; freeShipping: boolean } | null {
  if (d.minSubtotal != null && subtotal < d.minSubtotal) return null;
  if (d.type === "PERCENT") return { amount: Math.round((subtotal * Math.min(100, Math.max(0, d.value))) / 100), freeShipping: false };
  if (d.type === "FIXED") return { amount: Math.min(subtotal, d.value), freeShipping: false };
  return { amount: 0, freeShipping: true };
}

export async function findValidCoupon(code: string | null | undefined): Promise<(Coupon & { discount: Discount }) | null> {
  if (!code) return null;
  const c = await db.coupon.findUnique({ where: { code: code.trim().toUpperCase() }, include: { discount: true } });
  if (!c || !c.isActive || !c.discount.isActive) return null;
  const now = new Date();
  if (c.discount.startsAt && c.discount.startsAt > now) return null;
  if (c.discount.endsAt && c.discount.endsAt < now) return null;
  if (c.usageLimit != null && c.usageCount >= c.usageLimit) return null;
  if (c.discount.usageLimit != null && c.discount.usageCount >= c.discount.usageLimit) return null;
  return c;
}

export async function evaluateCoupon(code: string | null | undefined, subtotal: number): Promise<DiscountResult> {
  const c = await findValidCoupon(code);
  if (!c) return null;
  const r = computeDiscount(c.discount, subtotal);
  return r ? { code: c.code, type: c.discount.type, ...r } : null;
}

export type Totals = {
  currency: string; // base
  subtotal: number; discount: DiscountResult; shipping: number | null; tax: TaxResult | null;
  taxTotal: number; dutiesTotal: number; total: number;
  shippingQuote: ShippingQuote | null; shippingOption: ShippingOption | null;
};

/**
 * Server-side totals for a cart, optionally for a destination and chosen shipping rate.
 * This is the single source of truth for every amount a customer pays.
 */
export async function computeTotals(lines: CartLine[], opts: { couponCode?: string | null; country?: string; region?: string; postalCode?: string; city?: string; rateId?: string }): Promise<Totals> {
  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
  const discount = await evaluateCoupon(opts.couponCode, subtotal);
  const goodsAfterDiscount = subtotal - (discount?.amount ?? 0);

  let shippingQuote: ShippingQuote | null = null, shippingOption: ShippingOption | null = null, shipping: number | null = null, tax: TaxResult | null = null;
  if (opts.country && lines.length) {
    shippingQuote = await quoteShipping({
      country: opts.country, postalCode: opts.postalCode, city: opts.city, subtotalBase: goodsAfterDiscount,
      items: lines.map((l) => ({ productId: l.productId, quantity: l.quantity, valueBase: l.unitPrice, ...l.ship })),
    });
    if (shippingQuote.status === "ok") {
      shippingOption = (opts.rateId && shippingQuote.options.find((o) => o.rateId === opts.rateId)) || null;
      if (shippingOption) shipping = discount?.freeShipping ? 0 : shippingOption.price;
    }
    if (shippingQuote.status === "ok" || shippingQuote.status === "quote_required" || shippingQuote.status === "no_rates") {
      // Allocate the discount proportionally so declared customs values reflect what is paid.
      const ratio = subtotal > 0 ? goodsAfterDiscount / subtotal : 1;
      tax = await calculateTaxes({
        country: opts.country, region: opts.region, shippingBase: shipping ?? 0, incoterm: shippingQuote.zone.incoterm,
        items: lines.map((l) => ({ hsCode: l.hsCode, countryOfOrigin: l.countryOfOrigin, valueBase: Math.round(l.lineTotal * ratio) })),
      });
    }
  }
  const taxTotal = tax?.taxTotal ?? 0, dutiesTotal = tax?.dutiesTotal ?? 0;
  return {
    currency: env.baseCurrency, subtotal, discount, shipping, tax, taxTotal, dutiesTotal,
    total: goodsAfterDiscount + (shipping ?? 0) + taxTotal + dutiesTotal,
    shippingQuote, shippingOption,
  };
}
