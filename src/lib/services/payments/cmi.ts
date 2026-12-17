import { createHash } from "node:crypto";
import { env } from "@/lib/env";
import { ISO_NUMERIC, toMajorString, decimalsFor } from "@/lib/money";
import { randomToken, safeEqual } from "@/lib/security/tokens";
import type { PaymentProvider } from "./types";

/**
 * CMI (Centre Monétique Interbancaire) — Morocco's card acquirer. 3D_PAY_HOSTING model:
 * the customer enters card details on CMI's hosted page; CMI then calls our callback
 * server-to-server with a signed payload (hash version 3, SHA-512). Only that verified
 * callback marks an order as paid. Settlement is in MAD unless your CMI contract
 * enables other currencies (CMI_CURRENCIES).
 */
const escape = (v: string) => v.replace(/\\/g, "\\\\").replace(/\|/g, "\\|");

export function cmiHash(params: Record<string, string>, storeKey: string): string {
  const keys = Object.keys(params)
    .filter((k) => !["hash", "encoding"].includes(k.toLowerCase()))
    .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
  const plain = keys.map((k) => escape((params[k] ?? "").trim())).join("|") + "|" + escape(storeKey);
  return createHash("sha512").update(plain, "utf8").digest("base64");
}

export function verifyCmiCallback(params: Record<string, string>): boolean {
  if (!env.cmi.storeKey || !params.HASH) return false;
  return safeEqual(cmiHash(params, env.cmi.storeKey), params.HASH);
}

export const cmiProvider: PaymentProvider = {
  id: "cmi",
  label: "Card (Visa / Mastercard — CMI)",
  currencies: env.cmi.currencies,
  isConfigured: () => !!(env.cmi.clientId && env.cmi.storeKey),
  missing: () => [!env.cmi.clientId && "CMI_CLIENT_ID", !env.cmi.storeKey && "CMI_STORE_KEY"].filter(Boolean) as string[],
  async start(order, urls) {
    const code = ISO_NUMERIC[order.chargeCurrency];
    if (!code) throw new Error(`No ISO numeric code for ${order.chargeCurrency}`);
    const addr = order.shippingAddress as { firstName?: string; lastName?: string; line1?: string; city?: string; postalCode?: string; country?: string };
    const fields: Record<string, string> = {
      clientid: env.cmi.clientId!,
      amount: toMajorString(order.chargeAmount, decimalsFor(order.chargeCurrency)),
      currency: code,
      oid: order.number,
      okUrl: urls.returnUrl,
      failUrl: urls.cancelUrl,
      callbackUrl: urls.callbackUrl,
      shopurl: urls.cancelUrl,
      TranType: "PreAuth",
      storetype: "3D_PAY_HOSTING",
      hashAlgorithm: "ver3",
      lang: order.locale === "ar" ? "ar" : order.locale === "fr" ? "fr" : "en",
      rnd: randomToken(12),
      encoding: "UTF-8",
      email: order.email,
      BillToName: `${addr.firstName ?? ""} ${addr.lastName ?? ""}`.trim(),
      BillToStreet1: addr.line1 ?? "",
      BillToCity: addr.city ?? "",
      BillToPostalCode: addr.postalCode ?? "",
      BillToCountry: addr.country ?? "",
      tel: order.phone ?? "",
      AutoRedirect: "true",
    };
    fields.HASH = cmiHash(fields, env.cmi.storeKey!);
    return { kind: "form", action: env.cmi.gatewayUrl, fields, providerRef: order.number };
  },
  // CMI refunds are performed from the CMI merchant back office (or its API under contract).
  async refund() {
    return { status: "MANUAL_REQUIRED", message: "Issue the refund in the CMI merchant back office, then record it here." };
  },
};
