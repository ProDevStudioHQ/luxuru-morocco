import { env } from "@/lib/env";
import { toMajorString, decimalsFor } from "@/lib/money";
import type { PaymentProvider } from "./types";

/**
 * PayPal Orders v2. Eligibility note: PayPal business features for Morocco-based
 * merchants are restricted; confirm cross-border receiving with PayPal before enabling.
 */
const apiBase = () => (env.paypal.mode === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com");

async function token(): Promise<string> {
  const res = await fetch(`${apiBase()}/v1/oauth2/token`, {
    method: "POST",
    headers: { Authorization: `Basic ${Buffer.from(`${env.paypal.clientId}:${env.paypal.clientSecret}`).toString("base64")}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`PayPal auth ${res.status}`);
  return ((await res.json()) as { access_token: string }).access_token;
}

export async function paypalRequest<T>(path: string, method: "GET" | "POST", body?: unknown, requestId?: string): Promise<T> {
  const res = await fetch(`${apiBase()}${path}`, {
    method,
    headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json", ...(requestId ? { "PayPal-Request-Id": requestId } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`PayPal ${res.status}: ${JSON.stringify(json).slice(0, 300)}`);
  return json as T;
}

/** Server-to-server signature verification through PayPal's verify-webhook-signature API. */
export async function verifyPaypalWebhook(headers: Headers, event: unknown): Promise<boolean> {
  if (!env.paypal.webhookId) return false;
  const r = await paypalRequest<{ verification_status: string }>("/v1/notifications/verify-webhook-signature", "POST", {
    auth_algo: headers.get("paypal-auth-algo"), cert_url: headers.get("paypal-cert-url"), transmission_id: headers.get("paypal-transmission-id"),
    transmission_sig: headers.get("paypal-transmission-sig"), transmission_time: headers.get("paypal-transmission-time"),
    webhook_id: env.paypal.webhookId, webhook_event: event,
  });
  return r.verification_status === "SUCCESS";
}

export type PaypalCapture = { id: string; status: string; purchase_units: { reference_id?: string; custom_id?: string; payments?: { captures?: { id: string; status: string; amount: { currency_code: string; value: string } }[] } }[] };

export const paypalProvider: PaymentProvider = {
  id: "paypal",
  label: "PayPal",
  currencies: env.paypal.currencies,
  isConfigured: () => !!(env.paypal.clientId && env.paypal.clientSecret && env.paypal.webhookId),
  missing: () => [!env.paypal.clientId && "PAYPAL_CLIENT_ID", !env.paypal.clientSecret && "PAYPAL_CLIENT_SECRET", !env.paypal.webhookId && "PAYPAL_WEBHOOK_ID"].filter(Boolean) as string[],
  async start(order, urls) {
    const o = await paypalRequest<{ id: string; links: { rel: string; href: string }[] }>("/v2/checkout/orders", "POST", {
      intent: "CAPTURE",
      purchase_units: [{ reference_id: order.number, custom_id: order.id, amount: { currency_code: order.chargeCurrency, value: toMajorString(order.chargeAmount, decimalsFor(order.chargeCurrency)) } }],
      payment_source: { paypal: { experience_context: { return_url: urls.callbackUrl, cancel_url: urls.cancelUrl, user_action: "PAY_NOW", shipping_preference: "NO_SHIPPING" } } },
    }, `order-${order.id}-${order.chargeAmount}`);
    const approve = o.links.find((l) => l.rel === "payer-action" || l.rel === "approve");
    if (!approve) throw new Error("PayPal did not return an approval link");
    return { kind: "redirect", url: approve.href, providerRef: o.id };
  },
  async refund(payment, amount) {
    const raw = payment.raw as { captureId?: string } | null;
    if (!raw?.captureId) return { status: "MANUAL_REQUIRED", message: "No capture id recorded" };
    const r = await paypalRequest<{ id: string; status: string }>(`/v2/payments/captures/${raw.captureId}/refund`, "POST", {
      amount: { currency_code: payment.currency, value: toMajorString(amount, decimalsFor(payment.currency)) },
    }, `refund-${payment.id}-${amount}-${Date.now()}`);
    return { status: r.status === "COMPLETED" ? "SUCCEEDED" : r.status === "PENDING" ? "PENDING" : "FAILED", providerRef: r.id };
  },
};
