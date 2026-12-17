import { createHmac } from "node:crypto";
import { env } from "@/lib/env";
import { safeEqual } from "@/lib/security/tokens";
import { decimalsFor } from "@/lib/money";
import type { PaymentProvider } from "./types";

/**
 * Stripe Checkout (hosted page). Eligibility note: Stripe does not currently onboard
 * Morocco-domiciled businesses; enable only with an eligible entity (e.g. EU/US company).
 */
const API = "https://api.stripe.com/v1";

function encode(obj: Record<string, unknown>, prefix = ""): string[] {
  const out: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (Array.isArray(v)) v.forEach((item, i) => (typeof item === "object" ? out.push(...encode(item as Record<string, unknown>, `${key}[${i}]`)) : out.push(`${encodeURIComponent(`${key}[${i}]`)}=${encodeURIComponent(String(item))}`)));
    else if (typeof v === "object") out.push(...encode(v as Record<string, unknown>, key));
    else out.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`);
  }
  return out;
}

export async function stripeRequest<T>(path: string, body?: Record<string, unknown>, idempotencyKey?: string): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${env.stripe.secretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
    body: body ? encode(body).join("&") : undefined,
    cache: "no-store",
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`Stripe ${res.status}: ${json?.error?.message ?? "error"}`);
  return json as T;
}

/** Verifies the Stripe-Signature header (v1 HMAC-SHA256, 5-minute tolerance). */
export function verifyStripeSignature(payload: string, header: string | null, secret: string, toleranceSec = 300): boolean {
  if (!header) return false;
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=") as [string, string]).filter((p) => p.length === 2).map(([k, v]) => [k, v]));
  const t = parts["t"];
  if (!t || Math.abs(Date.now() / 1000 - Number(t)) > toleranceSec) return false;
  const expected = createHmac("sha256", secret).update(`${t}.${payload}`).digest("hex");
  const sigs = header.split(",").filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  return sigs.some((s) => safeEqual(s, expected));
}

export const stripeProvider: PaymentProvider = {
  id: "stripe",
  label: "Card (Stripe)",
  currencies: env.stripe.currencies,
  isConfigured: () => !!(env.stripe.secretKey && env.stripe.webhookSecret),
  missing: () => [!env.stripe.secretKey && "STRIPE_SECRET_KEY", !env.stripe.webhookSecret && "STRIPE_WEBHOOK_SECRET"].filter(Boolean) as string[],
  async start(order, urls) {
    // Stripe amounts are in the currency's smallest unit; our minor units match for 0/2-decimal currencies.
    if (decimalsFor(order.chargeCurrency) === 3) throw new Error("3-decimal currencies are not supported by this Stripe integration");
    const session = await stripeRequest<{ id: string; url: string }>(
      "/checkout/sessions",
      {
        mode: "payment",
        customer_email: order.email,
        client_reference_id: order.id,
        success_url: `${urls.returnUrl}${urls.returnUrl.includes("?") ? "&" : "?"}session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: urls.cancelUrl,
        locale: order.locale === "ar" ? "auto" : order.locale,
        metadata: { orderId: order.id, orderNumber: order.number },
        payment_intent_data: { metadata: { orderId: order.id, orderNumber: order.number } },
        line_items: [{ quantity: 1, price_data: { currency: order.chargeCurrency.toLowerCase(), unit_amount: order.chargeAmount, product_data: { name: `Order ${order.number}` } } }],
      },
      `checkout-${order.id}-${order.chargeAmount}-${order.chargeCurrency}`,
    );
    return { kind: "redirect", url: session.url, providerRef: session.id };
  },
  async refund(payment, amount) {
    const raw = payment.raw as { payment_intent?: string } | null;
    if (!raw?.payment_intent) return { status: "MANUAL_REQUIRED", message: "No payment_intent recorded" };
    const r = await stripeRequest<{ id: string; status: string }>("/refunds", { payment_intent: raw.payment_intent, amount }, `refund-${payment.id}-${amount}-${Date.now()}`);
    return { status: r.status === "succeeded" ? "SUCCEEDED" : r.status === "failed" ? "FAILED" : "PENDING", providerRef: r.id };
  },
};
