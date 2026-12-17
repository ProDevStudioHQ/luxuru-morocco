import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { paypalRequest, type PaypalCapture } from "@/lib/services/payments/paypal";
import { markOrderPaid, markPaymentFailed } from "@/lib/services/orders";
import { parseMajor, decimalsFor } from "@/lib/money";

/**
 * Buyer returns from PayPal approval. We capture server-to-server; the order is marked paid
 * only from PayPal's capture response (and confirmed again by the webhook), never from the redirect.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const number = url.searchParams.get("order") ?? "";
  const token = url.searchParams.get("token") ?? ""; // PayPal order id
  const order = await db.order.findUnique({ where: { number: number.slice(0, 40) } });
  const back = `${env.siteUrl}/${order?.locale ?? "en"}/checkout/return?order=${encodeURIComponent(number)}`;
  if (!order || !/^[A-Z0-9]{10,30}$/.test(token)) return NextResponse.redirect(back);
  const payment = await db.payment.findUnique({ where: { provider_providerRef: { provider: "paypal", providerRef: token } } });
  if (!payment || payment.orderId !== order.id) return NextResponse.redirect(back);
  try {
    const cap = await paypalRequest<PaypalCapture>(`/v2/checkout/orders/${token}/capture`, "POST", {}, `capture-${token}`);
    const c = cap.purchase_units[0]?.payments?.captures?.[0];
    if (cap.status === "COMPLETED" && c?.status === "COMPLETED") {
      await markOrderPaid({ orderId: order.id, provider: "paypal", providerRef: token, amount: parseMajor(c.amount.value, decimalsFor(c.amount.currency_code)) ?? -1, currency: c.amount.currency_code, raw: { captureId: c.id } });
    } else if (c?.status === "DECLINED") {
      await markPaymentFailed({ orderId: order.id, provider: "paypal", providerRef: token, reason: "DECLINED" });
    }
  } catch (e) {
    console.error("[paypal capture]", e);
  }
  return NextResponse.redirect(back);
}
