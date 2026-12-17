import type { ShipmentStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { intlLocale, isLocale, type Locale } from "@/lib/i18n/config";
import { sendEmail } from "./email";
import { orderUrl } from "./orders";
import { carrierLabel, trackingUrl } from "./shipping/engine";
import { providerById } from "./payments";

const STATUS_LABEL: Record<ShipmentStatus, string> = {
  PENDING: "Pending", LABEL_CREATED: "Label created", IN_TRANSIT: "In transit", OUT_FOR_DELIVERY: "Out for delivery", DELIVERED: "Delivered", EXCEPTION: "Delivery exception", RETURNED: "Returned to sender",
};

export async function createShipment(orderId: string, input: { carrier: string; service?: string; trackingNumber?: string; trackingUrl?: string; insured: boolean; insuredValue?: number; packages: unknown[] }, actorId: string) {
  const order = await db.order.findUniqueOrThrow({ where: { id: orderId } });
  if (!["PAID", "PROCESSING", "SHIPPED"].includes(order.status)) throw new Error("Only paid orders can be shipped");
  const url = input.trackingUrl || (input.trackingNumber ? trackingUrl(input.carrier, input.trackingNumber) : null);
  const shipment = await db.shipment.create({
    data: {
      orderId, carrier: input.carrier, service: input.service, trackingNumber: input.trackingNumber, trackingUrl: url,
      status: input.trackingNumber ? "IN_TRANSIT" : "PENDING", insured: input.insured, insuredValue: input.insuredValue,
      packages: input.packages as object[], shippedAt: input.trackingNumber ? new Date() : null,
      events: [{ at: new Date().toISOString(), status: input.trackingNumber ? "IN_TRANSIT" : "PENDING" }],
    },
  });
  if (input.trackingNumber) {
    await db.order.update({ where: { id: orderId }, data: { status: "SHIPPED" } });
    const locale = (isLocale(order.locale) ? order.locale : "en") as Locale;
    await sendEmail(order.email, "shipped", locale, { number: order.number, carrier: carrierLabel(input.carrier), tracking: input.trackingNumber, trackingUrl: url, url: orderUrl(order) });
  }
  await db.auditLog.create({ data: { actorId, action: "SHIPMENT_CREATED", entity: "Order", entityId: orderId, data: { shipmentId: shipment.id } } });
  return shipment;
}

export async function updateShipment(shipmentId: string, patch: { status: ShipmentStatus; trackingNumber?: string; carrier?: string; notify: boolean }, actorId: string) {
  const s = await db.shipment.findUniqueOrThrow({ where: { id: shipmentId }, include: { order: true } });
  const tracking = patch.trackingNumber || s.trackingNumber;
  const carrier = patch.carrier || s.carrier;
  const events = Array.isArray(s.events) ? [...(s.events as object[])] : [];
  events.push({ at: new Date().toISOString(), status: patch.status });
  const updated = await db.shipment.update({
    where: { id: shipmentId },
    data: {
      status: patch.status, trackingNumber: tracking, carrier, trackingUrl: tracking ? trackingUrl(carrier, tracking) ?? s.trackingUrl : s.trackingUrl, events,
      shippedAt: s.shippedAt ?? (patch.status === "IN_TRANSIT" ? new Date() : null), deliveredAt: patch.status === "DELIVERED" ? new Date() : s.deliveredAt,
    },
  });
  const order = s.order;
  const locale = (isLocale(order.locale) ? order.locale : "en") as Locale;
  if (patch.status === "DELIVERED") {
    const all = await db.shipment.findMany({ where: { orderId: order.id } });
    if (all.every((x) => x.status === "DELIVERED")) await db.order.update({ where: { id: order.id }, data: { status: "DELIVERED" } });
    if (patch.notify) await sendEmail(order.email, "delivered", locale, { number: order.number, url: orderUrl(order) });
  } else if (["IN_TRANSIT", "OUT_FOR_DELIVERY"].includes(patch.status) && ["PAID", "PROCESSING"].includes(order.status)) {
    await db.order.update({ where: { id: order.id }, data: { status: "SHIPPED" } });
  }
  if (patch.notify && patch.status !== "DELIVERED") {
    if (!s.trackingNumber && tracking) await sendEmail(order.email, "shipped", locale, { number: order.number, carrier: carrierLabel(carrier), tracking, trackingUrl: updated.trackingUrl, url: orderUrl(order) });
    else await sendEmail(order.email, "trackingUpdate", locale, { number: order.number, status: STATUS_LABEL[patch.status], trackingUrl: updated.trackingUrl, url: orderUrl(order) });
  }
  await db.auditLog.create({ data: { actorId, action: "SHIPMENT_UPDATED", entity: "Order", entityId: order.id, data: { shipmentId, status: patch.status } } });
}

/** Refunds go through the provider that took the payment. Manual providers are recorded as such. */
export async function refundPayment(paymentId: string, amount: number, reason: string, actorId: string, manualReference?: string) {
  const payment = await db.payment.findUniqueOrThrow({ where: { id: paymentId }, include: { order: true, refunds: true } });
  if (payment.status !== "SUCCEEDED" && payment.status !== "PARTIALLY_REFUNDED") throw new Error("Only captured payments can be refunded");
  const already = payment.refunds.filter((r) => r.status === "SUCCEEDED" || r.status === "PENDING").reduce((s, r) => s + r.amount, 0);
  if (amount <= 0 || amount + already > payment.amount) throw new Error("Refund exceeds the captured amount");
  const provider = providerById(payment.provider);
  let outcome = manualReference
    ? { status: "SUCCEEDED" as const, providerRef: manualReference }
    : provider?.refund ? await provider.refund(payment, amount) : { status: "MANUAL_REQUIRED" as const };
  if (outcome.status === "MANUAL_REQUIRED" && manualReference) outcome = { status: "SUCCEEDED", providerRef: manualReference };
  const refund = await db.refund.create({ data: { orderId: payment.orderId, paymentId, amount, currency: payment.currency, reason, status: outcome.status, providerRef: outcome.providerRef, actorId } });
  if (outcome.status === "SUCCEEDED") {
    const total = already + amount;
    const full = total >= payment.amount;
    await db.payment.update({ where: { id: paymentId }, data: { status: full ? "REFUNDED" : "PARTIALLY_REFUNDED" } });
    await db.order.update({ where: { id: payment.orderId }, data: { status: full ? "REFUNDED" : "PARTIALLY_REFUNDED" } });
    const o = payment.order;
    const locale = (isLocale(o.locale) ? o.locale : "en") as Locale;
    await sendEmail(o.email, "refund", locale, { number: o.number, amount: formatMoney(amount, payment.currency, intlLocale(locale)), url: orderUrl(o) });
  }
  await db.auditLog.create({ data: { actorId, action: "REFUND", entity: "Order", entityId: payment.orderId, data: { refundId: refund.id, amount, status: outcome.status } } });
  return refund;
}
