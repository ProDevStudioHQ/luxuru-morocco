import { db } from "@/lib/db";
import { getCurrentUser, isStaff } from "@/lib/auth/session";
import { orderWhere } from "@/lib/admin/orders-query";
import { toMajorString, decimalsFor } from "@/lib/money";

export const dynamic = "force-dynamic";

/** CSV-escape and neutralise spreadsheet formula injection. */
const cell = (v: unknown) => {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!isStaff(user)) return new Response("Forbidden", { status: 403 });
  const u = new URL(req.url).searchParams;
  const orders = await db.order.findMany({
    where: orderWhere({ q: u.get("q") ?? "", status: u.get("status") ?? "", country: u.get("country") ?? "", from: u.get("from") ?? "", to: u.get("to") ?? "" }),
    orderBy: { createdAt: "desc" }, take: 10000, include: { items: { select: { sku: true, quantity: true } } },
  });
  const head = ["number", "created_at", "status", "email", "country", "incoterm", "base_currency", "subtotal", "discount", "shipping", "taxes", "duties", "total", "charge_currency", "charge_amount", "exchange_rate", "payment_provider", "shipping_method", "coupon", "items"];
  const lines = [head.join(",")];
  for (const o of orders) {
    const d = decimalsFor(o.baseCurrency);
    lines.push([o.number, o.createdAt.toISOString(), o.status, o.email, o.shippingCountry, o.incoterm, o.baseCurrency,
      toMajorString(o.subtotal, d), toMajorString(o.discountTotal, d), toMajorString(o.shippingTotal, d), toMajorString(o.taxTotal, d), toMajorString(o.dutiesTotal, d), toMajorString(o.total, d),
      o.chargeCurrency, toMajorString(o.chargeAmount, decimalsFor(o.chargeCurrency)), o.exchangeRate.toString(), o.paymentProvider, o.shippingMethod, o.couponCode,
      o.items.map((i) => `${i.sku}x${i.quantity}`).join(" ")].map(cell).join(","));
  }
  await db.auditLog.create({ data: { actorId: user!.id, action: "EXPORT", entity: "Order", data: { count: orders.length } } });
  return new Response("﻿" + lines.join("\r\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="orders-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" } });
}
