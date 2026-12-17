import { db } from "@/lib/db";
import { verifyCmiCallback } from "@/lib/services/payments/cmi";
import { processOnce } from "@/lib/services/webhooks";
import { markOrderPaid, markPaymentFailed } from "@/lib/services/orders";
import { parseMajor, decimalsFor, ISO_NUMERIC } from "@/lib/money";

/**
 * CMI server-to-server callback (3D_PAY_HOSTING). The payload is authenticated with the
 * store key hash. CMI expects a plain-text response: "ACTION=POSTAUTH" to capture an
 * approved pre-authorisation, or "APPROVED"/"FAILURE" otherwise.
 */
const text = (body: string, status = 200) => new Response(body, { status, headers: { "Content-Type": "text/plain" } });

export async function POST(req: Request) {
  const form = await req.formData();
  const params: Record<string, string> = {};
  for (const [k, v] of form.entries()) params[k] = String(v);
  if (!verifyCmiCallback(params)) return text("FAILURE", 400);

  const order = await db.order.findUnique({ where: { number: params.oid ?? "" } });
  if (!order) return text("FAILURE", 404);
  const approved = params.ProcReturnCode === "00" && params.Response === "Approved";
  const currency = Object.entries(ISO_NUMERIC).find(([, n]) => n === params.currency)?.[0] ?? "";
  const eventId = `${params.oid}:${params.TransId ?? params.HostRefNum ?? params.rnd}`;
  try {
    await processOnce("cmi", eventId, approved ? "approved" : "declined", params, async () => {
      if (approved) {
        await markOrderPaid({ orderId: order.id, provider: "cmi", providerRef: order.number, amount: parseMajor(params.amount ?? "", decimalsFor(currency)) ?? -1, currency, raw: { TransId: params.TransId, AuthCode: params.AuthCode, HostRefNum: params.HostRefNum } });
      } else {
        await markPaymentFailed({ orderId: order.id, provider: "cmi", providerRef: order.number, reason: `${params.ProcReturnCode ?? ""} ${params.ErrMsg ?? ""}`.trim() });
      }
      return "PROCESSED";
    });
  } catch (e) {
    console.error("[cmi callback]", e);
    return text("FAILURE", 500);
  }
  return text(approved ? "ACTION=POSTAUTH" : "APPROVED");
}
