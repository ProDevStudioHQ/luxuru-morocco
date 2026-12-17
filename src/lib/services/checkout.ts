import { z } from "zod";
import { env } from "@/lib/env";
import { convertMinor, decimalsFor } from "@/lib/money";
import { addressRule, isCountry, normalizePhone } from "@/lib/countries";
import type { Locale } from "@/lib/i18n/config";
import { cartLines, getCart, type CartLine } from "./cart";
import { computeTotals, type Totals } from "./pricing";
import { listCurrencies, type CurrencyInfo } from "./currency";
import { activeProviders, chargeCurrencyFor } from "./payments";

export const addressSchema = z.object({
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  company: z.string().trim().max(120).optional(),
  line1: z.string().trim().min(3).max(200),
  line2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(1).max(120),
  region: z.string().trim().max(120).optional(),
  postalCode: z.string().trim().max(20).optional(),
  country: z.string().length(2).refine(isCountry, "country"),
  phone: z.string().trim().max(30),
});
export type AddressInput = z.infer<typeof addressSchema>;

/** Country-specific validation (postal code format, required region, international phone). */
export function validateAddress(a: AddressInput): Record<string, string> {
  const errors: Record<string, string> = {};
  const rule = addressRule(a.country);
  if (rule.postalRequired && !a.postalCode) errors.postalCode = "required";
  if (a.postalCode && rule.postalPattern && !rule.postalPattern.test(a.postalCode)) errors.postalCode = "format";
  if (rule.regionRequired && !a.region) errors.region = "required";
  if (!normalizePhone(a.phone)) errors.phone = "format";
  return errors;
}

export type PaymentOption = { id: string; label: string; chargeCurrency: string; chargeAmount: number; rate: number; rateAt: string | null; available: boolean };

export type CheckoutQuote = {
  lines: Pick<CartLine, "id" | "name" | "variantTitle" | "options" | "imageUrl" | "imageAlt" | "quantity" | "lineTotal" | "available" | "maxQuantity">[];
  subtotal: number; discount: number; coupon: string | null; shipping: number | null; taxTotal: number; dutiesTotal: number; total: number;
  shippingStatus: "ok" | "quote_required" | "no_rates" | "no_zone" | "restricted" | "pending";
  shippingOptions: { rateId: string; name: string; price: number; minDays: number | null; maxDays: number | null; insured: boolean; isDemo: boolean }[];
  selectedRateId: string | null;
  tax: { incoterm: "DAP" | "DDP"; disclosure: string; collected: { name: string; ratePercent: number; amount: number }[]; estimatedOnDelivery: { name: string; ratePercent: number; amount: number }[]; calculable: boolean } | null;
  payments: PaymentOption[];
  stockIssue: boolean;
};

function chargeFor(totalBase: number, cur: CurrencyInfo | undefined) {
  if (!cur || cur.rate === null) return null;
  const rate = cur.code === env.baseCurrency ? 1 : cur.rate;
  return { amount: cur.code === env.baseCurrency ? totalBase : convertMinor(totalBase, rate, decimalsFor(env.baseCurrency), cur.decimals), rate, rateAt: cur.rateUpdatedAt?.toISOString() ?? null };
}

export async function buildCheckout(locale: Locale, input: { country?: string; region?: string; postalCode?: string; city?: string; rateId?: string; displayCurrency: string }): Promise<{ quote: CheckoutQuote; totals: Totals; lines: CartLine[]; cartId: string | null; couponCode: string | null }> {
  const cart = await getCart();
  const lines = cart && !cart.convertedOrderId ? cartLines(cart, locale) : [];
  const totals = await computeTotals(lines, { couponCode: cart?.couponCode, country: input.country, region: input.region, postalCode: input.postalCode, city: input.city, rateId: input.rateId });
  const currencies = await listCurrencies();
  const sq = totals.shippingQuote;
  const ready = !!totals.shippingOption;
  const payments: PaymentOption[] = activeProviders().map((p) => {
    const code = chargeCurrencyFor(p, input.displayCurrency, currencies.map((c) => c.code));
    const charge = code ? chargeFor(totals.total, currencies.find((c) => c.code === code)) : null;
    return { id: p.id, label: p.label, chargeCurrency: code ?? "", chargeAmount: charge?.amount ?? 0, rate: charge?.rate ?? 0, rateAt: charge?.rateAt ?? null, available: !!charge && ready };
  });
  return {
    lines, totals, cartId: cart?.id ?? null, couponCode: totals.discount?.code ?? null,
    quote: {
      lines: lines.map(({ id, name, variantTitle, options, imageUrl, imageAlt, quantity, lineTotal, available, maxQuantity }) => ({ id, name, variantTitle, options, imageUrl, imageAlt, quantity, lineTotal, available, maxQuantity })),
      subtotal: totals.subtotal, discount: totals.discount?.amount ?? 0, coupon: totals.discount?.code ?? null,
      shipping: totals.shipping, taxTotal: totals.taxTotal, dutiesTotal: totals.dutiesTotal, total: totals.total,
      shippingStatus: !input.country ? "pending" : sq ? sq.status : "pending",
      shippingOptions: sq?.status === "ok" ? sq.options.map((o) => ({ rateId: o.rateId, name: o.name, price: totals.discount?.freeShipping ? 0 : o.price, minDays: o.minDays, maxDays: o.maxDays, insured: o.insured, isDemo: o.isDemo })) : [],
      selectedRateId: totals.shippingOption?.rateId ?? null,
      tax: totals.tax ? {
        incoterm: totals.tax.incoterm, disclosure: totals.tax.disclosure, calculable: totals.tax.calculable,
        collected: totals.tax.collected.map((l) => ({ name: l.name, ratePercent: l.ratePercent, amount: l.amount })),
        estimatedOnDelivery: totals.tax.estimatedOnDelivery.map((l) => ({ name: l.name, ratePercent: l.ratePercent, amount: l.amount })),
      } : null,
      payments,
      stockIssue: lines.some((l) => !l.available),
    },
  };
}
