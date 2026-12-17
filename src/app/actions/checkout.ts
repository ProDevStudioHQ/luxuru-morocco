"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getCurrentUser } from "@/lib/auth/session";
import { rateLimit } from "@/lib/security/rate-limit";
import { ipKey } from "@/lib/security/request";
import { normalizePhone } from "@/lib/countries";
import { addressSchema, buildCheckout, validateAddress, type CheckoutQuote } from "@/lib/services/checkout";
import { createOrder, orderUrl, startPayment, CheckoutError } from "@/lib/services/orders";
import { getProvider } from "@/lib/services/payments";
import { sendEmail } from "@/lib/services/email";
import { formatMoney, convertMinor, decimalsFor } from "@/lib/money";
import { intlLocale } from "@/lib/i18n/config";
import { getDisplayCurrency } from "@/lib/services/currency";

const loc = (l: string): Locale => (isLocale(l) ? l : "en");

export async function quoteCheckoutAction(locale: string, input: { country?: string; region?: string; postalCode?: string; city?: string; rateId?: string }): Promise<CheckoutQuote> {
  const display = await getDisplayCurrency();
  const country = input.country && /^[A-Z]{2}$/.test(input.country) ? input.country : undefined;
  const { quote } = await buildCheckout(loc(locale), { ...input, country, displayCurrency: display.code });
  return quote;
}

const placeSchema = z.object({
  email: z.email().max(200),
  marketing: z.boolean().default(false),
  shipping: addressSchema,
  billingSame: z.boolean().default(true),
  billing: addressSchema.optional(),
  rateId: z.string().min(1).max(80),
  provider: z.string().min(1).max(30),
  expectedChargeAmount: z.number().int().nonnegative(),
  expectedChargeCurrency: z.string().length(3),
  acceptTerms: z.literal(true),
  note: z.string().max(1000).optional(),
  saveAddress: z.boolean().default(false),
});
export type PlaceOrderInput = z.input<typeof placeSchema>;

export type PlaceOrderResult =
  | { ok: true; kind: "redirect"; url: string }
  | { ok: true; kind: "form"; action: string; fields: Record<string, string> }
  | { ok: false; error: "validation" | "totals_changed" | "stock" | "shipping" | "payment" | "rate_limited" | "empty"; fields?: Record<string, string>; quote?: CheckoutQuote };

/**
 * Creates the order from the server-side cart and starts payment. All amounts are
 * recomputed here; if they differ from what the customer saw, nothing is charged.
 */
export async function placeOrderAction(localeRaw: string, raw: PlaceOrderInput): Promise<PlaceOrderResult> {
  const locale = loc(localeRaw);
  if (!rateLimit(await ipKey("place-order"), 10, 600_000).ok) return { ok: false, error: "rate_limited" };
  const parsed = placeSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "validation", fields: Object.fromEntries(parsed.error.issues.map((i) => [i.path.join("."), i.message])) };
  const input = parsed.data;
  const addrErrors = validateAddress(input.shipping);
  if (Object.keys(addrErrors).length) return { ok: false, error: "validation", fields: Object.fromEntries(Object.entries(addrErrors).map(([k, v]) => [`shipping.${k}`, v])) };

  const display = await getDisplayCurrency();
  const { quote, totals, lines, cartId, couponCode } = await buildCheckout(locale, { country: input.shipping.country, region: input.shipping.region, postalCode: input.shipping.postalCode, city: input.shipping.city, rateId: input.rateId, displayCurrency: display.code });
  if (!cartId || !lines.length) return { ok: false, error: "empty" };
  if (quote.stockIssue) return { ok: false, error: "stock", quote };
  if (!totals.shippingOption) return { ok: false, error: "shipping", quote };
  const pay = quote.payments.find((p) => p.id === input.provider && p.available);
  const provider = getProvider(input.provider);
  if (!pay || !provider) return { ok: false, error: "payment", quote };
  if (pay.chargeAmount !== input.expectedChargeAmount || pay.chargeCurrency !== input.expectedChargeCurrency) return { ok: false, error: "totals_changed", quote };

  const user = await getCurrentUser();
  const phone = normalizePhone(input.shipping.phone)!;
  const tax = totals.tax!;
  try {
    const { order, accessToken } = await createOrder({
      userId: user?.id ?? null, email: input.email, phone, locale,
      lines: lines.map((l) => ({ productId: l.productId, variantId: l.variantId, sku: l.sku, name: l.name, variantTitle: l.variantTitle, imageUrl: l.imageUrl, unitPrice: l.unitPrice, quantity: l.quantity, hsCode: l.hsCode, countryOfOrigin: l.countryOfOrigin, weightKg: l.ship.weightKg })),
      totals: { subtotal: totals.subtotal, discountTotal: totals.discount?.amount ?? 0, shippingTotal: totals.shipping ?? 0, taxTotal: totals.taxTotal, dutiesTotal: totals.dutiesTotal, total: totals.total },
      charge: { currency: pay.chargeCurrency, amount: pay.chargeAmount, rate: pay.rate, rateAt: pay.rateAt ? new Date(pay.rateAt) : null, displayCurrency: display.code },
      incoterm: tax.incoterm, taxBreakdown: { collected: tax.collected, estimatedOnDelivery: tax.estimatedOnDelivery, calculable: tax.calculable }, taxDisclosure: tax.disclosure,
      couponCode, shippingAddress: { ...input.shipping, phone }, billingAddress: input.billingSame ? null : (input.billing ?? null),
      shipping: { rateId: totals.shippingOption.rateId, name: totals.shippingOption.name, minDays: totals.shippingOption.minDays, maxDays: totals.shippingOption.maxDays },
      paymentProvider: provider.id, customerNote: input.note?.trim() || null, cartId,
    });

    if (user) {
      if (input.marketing && !user.marketingConsent) await db.user.update({ where: { id: user.id }, data: { marketingConsent: true, consentAt: new Date() } });
      if (input.saveAddress) {
        const s = input.shipping;
        const exists = await db.address.findFirst({ where: { userId: user.id, line1: s.line1, postalCode: s.postalCode ?? null, country: s.country } });
        if (!exists) await db.address.create({ data: { userId: user.id, firstName: s.firstName, lastName: s.lastName, company: s.company, line1: s.line1, line2: s.line2, city: s.city, region: s.region, postalCode: s.postalCode, country: s.country, phone } });
      }
    }

    const start = await startPayment(order);
    const fmt = (m: number) => formatMoney(m, order.chargeCurrency, intlLocale(locale));
    const toCharge = (b: number) => convertMinor(b, pay.rate, decimalsFor(env.baseCurrency), decimalsFor(order.chargeCurrency));
    await sendEmail(order.email, "orderReceived", locale, {
      number: order.number, url: orderUrl(order, accessToken), total: fmt(order.chargeAmount),
      lines: lines.map((l) => ({ name: l.name, quantity: l.quantity, total: fmt(toCharge(l.lineTotal)) })),
      instructions: start.kind === "instructions" ? env.bankTransfer.instructions?.replace("{reference}", order.number) : undefined,
    });
    if (start.kind === "redirect") return { ok: true, kind: "redirect", url: start.url };
    if (start.kind === "form") return { ok: true, kind: "form", action: start.action, fields: start.fields };
    return { ok: true, kind: "redirect", url: orderUrl(order, accessToken).replace(env.siteUrl, "") };
  } catch (e) {
    if (e instanceof CheckoutError) return { ok: false, error: e.code === "stock" ? "stock" : "payment", quote: (await buildCheckout(locale, { country: input.shipping.country, rateId: input.rateId, displayCurrency: display.code })).quote };
    console.error("[checkout] place order failed", e);
    return { ok: false, error: "payment" };
  }
}

/** Step 1: remember the contact e-mail on the cart; reminder consent is opt-in and separate from marketing. */
export async function saveCheckoutContactAction(email: string, reminderConsent: boolean) {
  const parsed = z.email().max(200).safeParse(email.trim().toLowerCase());
  const { getCart } = await import("@/lib/services/cart");
  const cart = await getCart();
  if (!parsed.success || !cart || cart.convertedOrderId) return;
  await db.cart.update({ where: { id: cart.id }, data: { email: parsed.data, recoveryConsent: reminderConsent } });
}

/** Shipping quotation for oversized / special handling orders (no price is invented). */
export async function requestShippingQuoteAction(localeRaw: string, input: { email: string; name: string; phone?: string; country: string; message?: string }) {
  if (!rateLimit(await ipKey("ship-quote"), 5, 600_000).ok) return { ok: false };
  const email = z.email().safeParse(input.email);
  if (!email.success || !/^[A-Z]{2}$/.test(input.country) || !input.name?.trim()) return { ok: false };
  const locale = loc(localeRaw);
  const { lines } = await buildCheckout(locale, { displayCurrency: env.baseCurrency });
  await db.quoteRequest.create({
    data: {
      type: "SHIPPING", name: input.name.trim().slice(0, 120), email: email.data.toLowerCase(), phone: input.phone?.slice(0, 40), country: input.country,
      message: (input.message ?? "").slice(0, 2000) || "Shipping quotation requested from checkout",
      options: { items: lines.map((l) => ({ sku: l.sku, name: l.name, qty: l.quantity, weightKg: l.ship.weightKg, oversized: l.ship.isOversized, fragile: l.ship.isFragile })) },
    },
  });
  if (env.adminNotifyEmail) await sendEmail(env.adminNotifyEmail, "adminMessage", "en", { kind: "shipping quotation request", from: input.name, body: `${input.country} — ${lines.map((l) => `${l.quantity}× ${l.sku}`).join(", ")}`, url: `${env.siteUrl}/admin/shipping?tab=quotes` });
  return { ok: true };
}
