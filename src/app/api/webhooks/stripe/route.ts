import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { verifyStripeSignature } from "@/lib/services/payments/stripe";
import { processOnce } from "@/lib/services/webhooks";
import { markOrderPaid, markPaymentFailed } from "@/lib/services/orders";

type Session = { id: string; payment_status: string; amount_total: number; currency: string; payment_intent: string | null; metadata?: { orderId?: string } };

export async function POST(req: Request) {
  if (!env.stripe.webhookSecret) return NextResponse.json({ error: "not configured" }, { status: 503 });
  const payload = await req.text();
  if (!verifyStripeSignature(payload, req.headers.get("stripe-signature"), env.stripe.webhookSecret)) {
    return NextResponse.json({ error: "invalid signature" }, { status: 400 });
  }
  const event = JSON.parse(payload) as { id: string; type: string; data: { object: Session } };
  try {
    await processOnce("stripe", event.id, event.type, event, async () => {
      const s = event.data.object;
      const orderId = s.metadata?.orderId;
      if (!orderId) return "IGNORED";
      switch (event.type) {
        case "checkout.session.completed":
        case "checkout.session.async_payment_succeeded":
          if (s.payment_status !== "paid") return "IGNORED"; // async methods settle later
          await markOrderPaid({ orderId, provider: "stripe", providerRef: s.id, amount: s.amount_total, currency: s.currency, raw: { payment_intent: s.payment_intent } });
          return "PROCESSED";
        case "checkout.session.async_payment_failed":
        case "checkout.session.expired":
          await markPaymentFailed({ orderId, provider: "stripe", providerRef: s.id, reason: event.type });
          return "PROCESSED";
        default:
          return "IGNORED";
      }
    });
  } catch (e) {
    console.error("[stripe webhook]", e);
    return NextResponse.json({ error: "processing failed" }, { status: 500 }); // Stripe will retry
  }
  return NextResponse.json({ received: true });
}
