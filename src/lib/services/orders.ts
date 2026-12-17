import { Prisma, type Order, type OrderStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { formatMoney, convertMinor, decimalsFor } from "@/lib/money";
import { intlLocale } from "@/lib/i18n/config";
import { randomToken, sha256 } from "@/lib/security/tokens";
import { sendEmail } from "./email";
import { trackServer } from "./analytics";
import { countryName } from "@/lib/countries";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getProvider } from "./payments";
import type { PaymentStart } from "./payments/types";

export class CheckoutError extends Error {
  constructor(public code: "stock" | "empty" | "shipping" | "payment" | "currency" | "invalid", message?: string) { super(message ?? code); }
}

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function generateOrderNumber(date = new Date()): string {
  const d = `${String(date.getUTCFullYear()).slice(2)}${String(date.getUTCMonth() + 1).padStart(2, "0")}${String(date.getUTCDate()).padStart(2, "0")}`;
  let r = "";
  const bytes = crypto.getRandomValues(new Uint8Array(5));
  for (const b of bytes) r += ALPHABET[b % ALPHABET.length];
  return `LM-${d}-${r}`;
}

export type NewOrderInput = {
  userId: string | null; email: string; phone: string | null; locale: Locale;
  lines: { productId: string; variantId: string; sku: string; name: string; variantTitle: string | null; imageUrl: string | null; unitPrice: number; quantity: number; hsCode: string | null; countryOfOrigin: string; weightKg: number | null }[];
  totals: { subtotal: number; discountTotal: number; shippingTotal: number; taxTotal: number; dutiesTotal: number; total: number };
  charge: { currency: string; amount: number; rate: number; rateAt: Date | null; displayCurrency: string };
  incoterm: "DAP" | "DDP"; taxBreakdown: unknown; taxDisclosure: string;
  couponCode: string | null; shippingAddress: Record<string, string | undefined>; billingAddress: Record<string, string | undefined> | null;
  shipping: { rateId: string; name: string; minDays: number | null; maxDays: number | null };
  paymentProvider: string; customerNote: string | null; cartId: string;
};

/**
 * Creates the order and reserves stock atomically. Stock is released again if the
 * payment fails or the order expires unpaid (see expireUnpaidOrders).
 */
export async function createOrder(input: NewOrderInput): Promise<{ order: Order; accessToken: string }> {
  const accessToken = randomToken(24);
  const order = await db.$transaction(async (tx) => {
    for (const l of input.lines) {
      const v = await tx.productVariant.findUnique({ where: { id: l.variantId } });
      if (!v || !v.isActive) throw new CheckoutError("stock");
      if (!v.allowBackorder) {
        const res = await tx.productVariant.updateMany({ where: { id: l.variantId, stock: { gte: l.quantity } }, data: { stock: { decrement: l.quantity } } });
        if (res.count !== 1) throw new CheckoutError("stock");
      } else {
        await tx.productVariant.update({ where: { id: l.variantId }, data: { stock: { decrement: l.quantity } } });
      }
    }
    let number = generateOrderNumber();
    for (let i = 0; i < 5 && (await tx.order.findUnique({ where: { number } })); i++) number = generateOrderNumber();
    const o = await tx.order.create({
      data: {
        number, userId: input.userId, email: input.email.toLowerCase(), phone: input.phone, locale: input.locale,
        status: "PENDING_PAYMENT", baseCurrency: env.baseCurrency,
        subtotal: input.totals.subtotal, discountTotal: input.totals.discountTotal, shippingTotal: input.totals.shippingTotal,
        taxTotal: input.totals.taxTotal, dutiesTotal: input.totals.dutiesTotal, total: input.totals.total,
        chargeCurrency: input.charge.currency, chargeAmount: input.charge.amount, exchangeRate: new Prisma.Decimal(input.charge.rate),
        exchangeRateAt: input.charge.rateAt, displayCurrency: input.charge.displayCurrency,
        incoterm: input.incoterm, taxBreakdown: input.taxBreakdown as Prisma.InputJsonValue, taxDisclosure: input.taxDisclosure,
        couponCode: input.couponCode, shippingAddress: input.shippingAddress as Prisma.InputJsonValue,
        billingAddress: (input.billingAddress ?? undefined) as Prisma.InputJsonValue | undefined,
        shippingCountry: input.shippingAddress.country!, shippingRateId: input.shipping.rateId, shippingMethod: input.shipping.name,
        shippingMinDays: input.shipping.minDays, shippingMaxDays: input.shipping.maxDays,
        paymentProvider: input.paymentProvider, customerNote: input.customerNote, accessTokenHash: sha256(accessToken),
        items: { create: input.lines.map((l) => ({ productId: l.productId, variantId: l.variantId, sku: l.sku, name: l.name, variantTitle: l.variantTitle, imageUrl: l.imageUrl, unitPrice: l.unitPrice, quantity: l.quantity, total: l.unitPrice * l.quantity, hsCode: l.hsCode, countryOfOrigin: l.countryOfOrigin, weightKg: l.weightKg })) },
      },
    });
    await tx.inventoryMovement.createMany({ data: input.lines.map((l) => ({ variantId: l.variantId, delta: -l.quantity, reason: "SALE", orderId: o.id })) });
    await tx.cart.update({ where: { id: input.cartId }, data: { convertedOrderId: o.id } });
    return o;
  });
  return { order, accessToken };
}

/**
 * Link to an order. With the one-time access token (only known right after checkout) it opens the
 * confirmation page directly. Later emails cannot include it (only its hash is stored), so they link
 * account holders to their order page and guests to the secure track-order page (number + emailed code).
 */
export function orderUrl(order: Pick<Order, "number" | "locale" | "userId">, accessToken?: string) {
  const locale = isLocale(order.locale) ? order.locale : "en";
  if (accessToken) return `${env.siteUrl}/${locale}/checkout/confirmation/${order.number}?t=${accessToken}`;
  if (order.userId) return `${env.siteUrl}/${locale}/account/orders/${order.number}`;
  return `${env.siteUrl}/${locale}/track-order?number=${encodeURIComponent(order.number)}`;
}

/** Begins payment with the provider. Records a CREATED payment; never marks it paid. */
export async function startPayment(order: Order): Promise<PaymentStart> {
  const provider = getProvider(order.paymentProvider ?? "");
  if (!provider) throw new CheckoutError("payment", "Payment provider unavailable");
  const locale = isLocale(order.locale) ? order.locale : "en";
  const urls = {
    returnUrl: `${env.siteUrl}/${locale}/checkout/return?order=${order.number}`,
    cancelUrl: `${env.siteUrl}/${locale}/checkout/return?order=${order.number}&cancelled=1`,
    callbackUrl: provider.id === "cmi" ? `${env.siteUrl}/api/payments/cmi/callback` : provider.id === "paypal" ? `${env.siteUrl}/api/payments/paypal/return?order=${order.number}` : `${env.siteUrl}/${locale}/checkout/return?order=${order.number}`,
  };
  const start = await provider.start(order, urls);
  await db.payment.upsert({
    where: { provider_providerRef: { provider: provider.id, providerRef: start.providerRef } },
    create: { orderId: order.id, provider: provider.id, providerRef: start.providerRef, status: start.kind === "instructions" ? "PENDING" : "CREATED", amount: order.chargeAmount, currency: order.chargeCurrency },
    update: {},
  });
  if (start.kind === "instructions") await db.order.update({ where: { id: order.id }, data: { status: "AWAITING_TRANSFER" } });
  return start;
}

const PAYABLE: OrderStatus[] = ["PENDING_PAYMENT", "AWAITING_TRANSFER", "PAYMENT_FAILED", "CANCELLED"];

/**
 * Called ONLY from verified provider events (webhook / signed callback / server-side capture)
 * or by an administrator confirming a bank transfer. Idempotent.
 */
export async function markOrderPaid(params: { orderId: string; provider: string; providerRef: string; amount: number; currency: string; raw?: unknown }) {
  const order = await db.order.findUnique({ where: { id: params.orderId }, include: { items: true } });
  if (!order) throw new Error("Order not found");
  if (params.amount !== order.chargeAmount || params.currency.toUpperCase() !== order.chargeCurrency) {
    await db.auditLog.create({ data: { action: "PAYMENT_AMOUNT_MISMATCH", entity: "Order", entityId: order.id, data: { expected: [order.chargeAmount, order.chargeCurrency], got: [params.amount, params.currency] } } });
    throw new Error("Payment amount/currency mismatch");
  }
  const wasCancelled = order.status === "CANCELLED";
  const updated = await db.$transaction(async (tx) => {
    await tx.payment.upsert({
      where: { provider_providerRef: { provider: params.provider, providerRef: params.providerRef } },
      create: { orderId: order.id, provider: params.provider, providerRef: params.providerRef, status: "SUCCEEDED", amount: params.amount, currency: params.currency.toUpperCase(), raw: (params.raw ?? undefined) as Prisma.InputJsonValue | undefined },
      update: { status: "SUCCEEDED", raw: (params.raw ?? undefined) as Prisma.InputJsonValue | undefined },
    });
    // Conditional transition guarantees single processing under concurrent webhooks.
    const res = await tx.order.updateMany({ where: { id: order.id, status: { in: PAYABLE } }, data: { status: "PAID", paidAt: new Date() } });
    if (res.count === 0) return false;
    if (wasCancelled) {
      // Stock was released on cancellation; reserve again and flag for review.
      for (const it of order.items) if (it.variantId) await tx.productVariant.update({ where: { id: it.variantId }, data: { stock: { decrement: it.quantity } } });
      await tx.auditLog.create({ data: { action: "PAID_AFTER_CANCELLATION", entity: "Order", entityId: order.id } });
    }
    for (const it of order.items) if (it.productId) await tx.product.update({ where: { id: it.productId }, data: { salesCount: { increment: it.quantity } } });
    if (order.couponCode) {
      const c = await tx.coupon.findUnique({ where: { code: order.couponCode } });
      if (c) {
        await tx.coupon.update({ where: { id: c.id }, data: { usageCount: { increment: 1 } } });
        await tx.discount.update({ where: { id: c.discountId }, data: { usageCount: { increment: 1 } } });
      }
    }
    return true;
  });
  if (!updated) return { alreadyProcessed: true };
  await trackServer({ type: "purchase", orderId: order.id, value: order.total, currency: order.baseCurrency, country: order.shippingCountry, userId: order.userId });
  const locale = (isLocale(order.locale) ? order.locale : "en") as Locale;
  const fmt = (m: number) => formatMoney(m, order.chargeCurrency, intlLocale(locale));
  const toCharge = (baseMinor: number) => convertMinor(baseMinor, Number(order.exchangeRate), decimalsFor(order.baseCurrency), decimalsFor(order.chargeCurrency));
  await sendEmail(order.email, "paymentConfirmed", locale, {
    number: order.number, url: orderUrl(order),
    lines: order.items.map((i) => ({ name: i.name, quantity: i.quantity, total: fmt(toCharge(i.total)) })),
    total: fmt(order.chargeAmount),
  });
  if (env.adminNotifyEmail) await sendEmail(env.adminNotifyEmail, "adminNewOrder", "en", { number: order.number, total: formatMoney(order.total, order.baseCurrency), country: countryName(order.shippingCountry), url: `${env.siteUrl}/admin/orders/${order.id}` });
  return { alreadyProcessed: false };
}

export async function markPaymentFailed(params: { orderId: string; provider: string; providerRef: string; reason?: string; raw?: unknown }) {
  const order = await db.order.findUnique({ where: { id: params.orderId }, include: { items: true } });
  if (!order) return;
  await db.payment.upsert({
    where: { provider_providerRef: { provider: params.provider, providerRef: params.providerRef } },
    create: { orderId: order.id, provider: params.provider, providerRef: params.providerRef, status: "FAILED", amount: order.chargeAmount, currency: order.chargeCurrency, failureReason: params.reason, raw: (params.raw ?? undefined) as Prisma.InputJsonValue | undefined },
    update: { status: "FAILED", failureReason: params.reason },
  });
  const res = await db.order.updateMany({ where: { id: order.id, status: "PENDING_PAYMENT" }, data: { status: "PAYMENT_FAILED" } });
  if (res.count) {
    await trackServer({ type: "payment_failed", orderId: order.id, value: order.total, currency: order.baseCurrency, country: order.shippingCountry });
    const locale = (isLocale(order.locale) ? order.locale : "en") as Locale;
    await sendEmail(order.email, "paymentFailed", locale, { number: order.number, url: orderUrl(order) });
  }
}

/** Releases reserved stock for an order (cancel / expiry). */
export async function cancelOrder(orderId: string, actorId?: string, reason = "CANCELLATION") {
  await db.$transaction(async (tx) => {
    const res = await tx.order.updateMany({ where: { id: orderId, status: { in: ["PENDING_PAYMENT", "AWAITING_TRANSFER", "PAYMENT_FAILED"] } }, data: { status: "CANCELLED", cancelledAt: new Date() } });
    if (!res.count) return;
    const items = await tx.orderItem.findMany({ where: { orderId } });
    for (const it of items) {
      if (!it.variantId) continue;
      await tx.productVariant.update({ where: { id: it.variantId }, data: { stock: { increment: it.quantity } } });
      await tx.inventoryMovement.create({ data: { variantId: it.variantId, delta: it.quantity, reason, orderId, actorId } });
    }
  });
}

/** Cron: expire unpaid card orders after 2 h and unpaid transfers after 7 days. */
export async function expireUnpaidOrders() {
  const cardCutoff = new Date(Date.now() - 2 * 3600e3), transferCutoff = new Date(Date.now() - 7 * 864e5);
  const stale = await db.order.findMany({
    where: { OR: [{ status: { in: ["PENDING_PAYMENT", "PAYMENT_FAILED"] }, createdAt: { lt: cardCutoff } }, { status: "AWAITING_TRANSFER", createdAt: { lt: transferCutoff } }] },
    select: { id: true },
  });
  for (const o of stale) await cancelOrder(o.id, undefined, "EXPIRED");
  return stale.length;
}

/** Guest access check for confirmation page. */
export async function orderForToken(number: string, token: string | undefined) {
  if (!token) return null;
  const o = await db.order.findUnique({ where: { number }, include: { items: true, shipments: true, payments: true } });
  return o && o.accessTokenHash === sha256(token) ? o : null;
}
