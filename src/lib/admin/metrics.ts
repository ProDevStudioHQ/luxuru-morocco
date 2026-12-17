import type { OrderStatus } from "@prisma/client";
import { db } from "@/lib/db";

/** Revenue counts only orders whose payment was confirmed by a verified provider event (or staff-confirmed transfer). */
export const CONFIRMED: OrderStatus[] = ["PAID", "PROCESSING", "SHIPPED", "DELIVERED", "PARTIALLY_REFUNDED"];

export async function salesMetrics(from: Date, to: Date) {
  const where = { status: { in: CONFIRMED }, paidAt: { gte: from, lt: to } };
  const [agg, refunds, byCountry, failed, checkouts, sessions, abandoned, recovered, items] = await Promise.all([
    db.order.aggregate({ where, _sum: { total: true }, _count: true }),
    db.refund.aggregate({ where: { status: "SUCCEEDED", createdAt: { gte: from, lt: to } }, _sum: { amount: true }, _count: true }),
    db.order.groupBy({ by: ["shippingCountry"], where, _sum: { total: true }, _count: true, orderBy: { _sum: { total: "desc" } }, take: 12 }),
    db.payment.count({ where: { status: "FAILED", createdAt: { gte: from, lt: to } } }),
    db.analyticsEvent.count({ where: { type: "checkout_started", createdAt: { gte: from, lt: to } } }),
    db.analyticsEvent.groupBy({ by: ["sessionId"], where: { createdAt: { gte: from, lt: to }, sessionId: { not: null } } }).then((r) => r.length),
    db.cart.count({ where: { convertedOrderId: null, updatedAt: { gte: from, lt: to, lte: new Date(Date.now() - 3600e3) }, items: { some: {} } } }),
    db.cart.count({ where: { recoveryEmailedAt: { gte: from, lt: to }, convertedOrderId: { not: null } } }),
    db.orderItem.groupBy({ by: ["productId", "name"], where: { order: where }, _sum: { quantity: true, total: true }, orderBy: { _sum: { total: "desc" } }, take: 10 }),
  ]);
  const revenue = agg._sum.total ?? 0;
  const orders = agg._count;
  return {
    revenue, orders, aov: orders ? Math.round(revenue / orders) : 0,
    refunds: refunds._count, failedPayments: failed, checkouts, sessions,
    conversion: sessions ? orders / sessions : null,
    abandonedCarts: abandoned, recoveredCarts: recovered,
    byCountry: byCountry.map((c) => ({ country: c.shippingCountry, orders: c._count, revenue: c._sum.total ?? 0 })),
    topProducts: items.map((i) => ({ productId: i.productId, name: i.name, quantity: i._sum.quantity ?? 0, revenue: i._sum.total ?? 0 })),
  };
}

export async function shippingPerformance(from: Date, to: Date) {
  const delivered = await db.shipment.findMany({ where: { deliveredAt: { gte: from, lt: to }, shippedAt: { not: null } }, select: { carrier: true, shippedAt: true, deliveredAt: true } });
  const by = new Map<string, number[]>();
  for (const s of delivered) {
    const days = (s.deliveredAt!.getTime() - s.shippedAt!.getTime()) / 864e5;
    by.set(s.carrier, [...(by.get(s.carrier) ?? []), days]);
  }
  const exceptions = await db.shipment.groupBy({ by: ["carrier"], where: { status: { in: ["EXCEPTION", "RETURNED"] }, updatedAt: { gte: from, lt: to } }, _count: true });
  return [...by.entries()].map(([carrier, d]) => ({ carrier, delivered: d.length, avgDays: d.reduce((a, b) => a + b, 0) / d.length, exceptions: exceptions.find((e) => e.carrier === carrier)?._count ?? 0 }));
}

export function range(sp: { from?: string; to?: string; days?: string }) {
  const days = Math.min(730, Math.max(1, Number(sp.days) || 30));
  const to = sp.to && /^\d{4}-\d{2}-\d{2}$/.test(sp.to) ? new Date(new Date(sp.to).getTime() + 864e5) : new Date();
  const from = sp.from && /^\d{4}-\d{2}-\d{2}$/.test(sp.from) ? new Date(sp.from) : new Date(to.getTime() - days * 864e5);
  return { from, to, days };
}

/** Daily confirmed revenue for a sparkline/bar chart. */
export async function dailyRevenue(from: Date, to: Date) {
  const rows = await db.order.findMany({ where: { status: { in: CONFIRMED }, paidAt: { gte: from, lt: to } }, select: { paidAt: true, total: true } });
  const map = new Map<string, number>();
  for (let t = new Date(from.toISOString().slice(0, 10)); t < to; t = new Date(t.getTime() + 864e5)) map.set(t.toISOString().slice(0, 10), 0);
  for (const r of rows) { const k = r.paidAt!.toISOString().slice(0, 10); map.set(k, (map.get(k) ?? 0) + r.total); }
  return [...map.entries()].map(([day, total]) => ({ day, total }));
}

/** True when `d` is missing or older than `days` days (helper keeps Date.now() out of render bodies). */
export function olderThan(d: Date | null | undefined, days: number): boolean {
  return !d || Date.now() - d.getTime() > days * 864e5;
}
