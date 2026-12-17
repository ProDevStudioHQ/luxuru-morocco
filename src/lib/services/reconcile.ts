import type { Order } from "@prisma/client";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { stripeRequest } from "./payments/stripe";
import { markOrderPaid, markPaymentFailed } from "./orders";

/**
 * Server-to-server status check with the provider (used when the customer returns before
 * the webhook arrives). The browser redirect itself is never trusted.
 */
export async function reconcileOrder(order: Order): Promise<void> {
  if (order.status !== "PENDING_PAYMENT") return;
  const payment = await db.payment.findFirst({ where: { orderId: order.id }, orderBy: { createdAt: "desc" } });
  if (!payment) return;
  try {
    if (payment.provider === "stripe" && env.stripe.secretKey) {
      const s = await stripeRequest<{ id: string; payment_status: string; status: string; amount_total: number; currency: string; payment_intent: string | null; metadata?: { orderId?: string } }>(`/checkout/sessions/${encodeURIComponent(payment.providerRef)}`);
      if (s.metadata?.orderId !== order.id) return;
      if (s.payment_status === "paid") await markOrderPaid({ orderId: order.id, provider: "stripe", providerRef: s.id, amount: s.amount_total, currency: s.currency, raw: { payment_intent: s.payment_intent } });
      else if (s.status === "expired") await markPaymentFailed({ orderId: order.id, provider: "stripe", providerRef: s.id, reason: "session expired" });
    }
  } catch (e) {
    console.error("[reconcile]", e);
  }
}
