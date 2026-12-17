import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyPaypalWebhook } from "@/lib/services/payments/paypal";
import { processOnce } from "@/lib/services/webhooks";
import { markOrderPaid, markPaymentFailed } from "@/lib/services/orders";
import { parseMajor, decimalsFor } from "@/lib/money";

type Capture = { id: string; status: string; amount: { currency_code: string; value: string }; custom_id?: string; supplementary_data?: { related_ids?: { order_id?: string } } };

export async function POST(req: Request) {
  const event = (await req.json().catch(() => null)) as { id: string; event_type: string; resource: Capture } | null;
  if (!event?.id) return NextResponse.json({ error: "bad request" }, { status: 400 });
  let valid = false;
  try { valid = await verifyPaypalWebhook(req.headers, event); } catch (e) { console.error("[paypal verify]", e); }
  if (!valid) return NextResponse.json({ error: "invalid signature" }, { status: 400 });
  try {
    await processOnce("paypal", event.id, event.event_type, event, async () => {
      const r = event.resource;
      const paypalOrderId = r.supplementary_data?.related_ids?.order_id;
      const payment = paypalOrderId ? await db.payment.findUnique({ where: { provider_providerRef: { provider: "paypal", providerRef: paypalOrderId } } }) : null;
      const orderId = r.custom_id || payment?.orderId;
      if (!orderId || !paypalOrderId) return "IGNORED";
      if (event.event_type === "PAYMENT.CAPTURE.COMPLETED") {
        const cur = r.amount.currency_code;
        await markOrderPaid({ orderId, provider: "paypal", providerRef: paypalOrderId, amount: parseMajor(r.amount.value, decimalsFor(cur)) ?? -1, currency: cur, raw: { captureId: r.id } });
        return "PROCESSED";
      }
      if (event.event_type === "PAYMENT.CAPTURE.DENIED" || event.event_type === "PAYMENT.CAPTURE.DECLINED") {
        await markPaymentFailed({ orderId, provider: "paypal", providerRef: paypalOrderId, reason: event.event_type });
        return "PROCESSED";
      }
      return "IGNORED";
    });
  } catch (e) {
    console.error("[paypal webhook]", e);
    return NextResponse.json({ error: "processing failed" }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
