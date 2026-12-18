/**
 * Server-side environment access. Never import this from client components:
 * only NEXT_PUBLIC_* values are safe for the browser, and none of those are secrets.
 */
function read(name: string): string | undefined {
  const v = process.env[name];
  return v && v.trim() !== "" ? v.trim() : undefined;
}

export const env = {
  /** Public address. Production falls back to the live domain so links never point at localhost. */
  siteUrl: (read("NEXT_PUBLIC_SITE_URL") ?? (process.env.NODE_ENV === "production" ? "https://prestigemajesticdesign.com" : "http://localhost:3000")).replace(/\/$/, ""),
  authSecret: read("AUTH_SECRET"),
  baseCurrency: (read("BASE_CURRENCY") ?? "EUR").toUpperCase(),
  /** Seeded demo products can be bought only in development, or when explicitly allowed (staging tests). */
  demoPurchasable: process.env.NODE_ENV !== "production" || read("ALLOW_DEMO_PURCHASE") === "true",
  isProd: process.env.NODE_ENV === "production",
  cronSecret: read("CRON_SECRET"),
  /** Shared with the admin dashboard app (luxuru-morocco-dashboiard) so it can refresh cached pages after a save. */
  dashboardRevalidateSecret: read("DASHBOARD_REVALIDATE_SECRET"),

  // Payments — comma separated list of enabled providers: cmi,stripe,paypal,bank_transfer
  paymentProviders: (read("PAYMENT_PROVIDERS") ?? read("PAYMENT_PROVIDER") ?? "")
    .split(",").map((s) => s.trim().toLowerCase()).filter(Boolean),
  stripe: { secretKey: read("STRIPE_SECRET_KEY"), webhookSecret: read("STRIPE_WEBHOOK_SECRET"), currencies: list("STRIPE_CURRENCIES", "EUR,USD,GBP") },
  paypal: {
    clientId: read("PAYPAL_CLIENT_ID"), clientSecret: read("PAYPAL_CLIENT_SECRET"), webhookId: read("PAYPAL_WEBHOOK_ID"),
    mode: (read("PAYPAL_MODE") ?? "sandbox") as "sandbox" | "live", currencies: list("PAYPAL_CURRENCIES", "EUR,USD,GBP"),
  },
  cmi: {
    clientId: read("CMI_CLIENT_ID"), storeKey: read("CMI_STORE_KEY"),
    gatewayUrl: read("CMI_GATEWAY_URL") ?? "https://testpayment.cmi.co.ma/fim/est3Dgate",
    currencies: list("CMI_CURRENCIES", "MAD"),
  },
  bankTransfer: { instructions: read("BANK_TRANSFER_INSTRUCTIONS"), currency: read("BANK_TRANSFER_CURRENCY") },

  // Shipping carriers (optional; manual zone rates work without them)
  shippingProvider: read("SHIPPING_PROVIDER")?.toLowerCase(),
  dhl: { apiKey: read("DHL_API_KEY"), apiSecret: read("DHL_API_SECRET"), accountNumber: read("DHL_ACCOUNT_NUMBER"), test: read("DHL_TEST_MODE") !== "false" },
  originPostalCode: read("SHIP_FROM_POSTAL_CODE"),
  originCity: read("SHIP_FROM_CITY"),

  // Tax
  taxProvider: (read("TAX_PROVIDER") ?? "rules").toLowerCase(),
  taxApiKey: read("TAX_API_KEY"),

  // Currency
  currencyProvider: (read("CURRENCY_PROVIDER") ?? "openexchangerates").toLowerCase(),
  currencyApiKey: read("CURRENCY_API_KEY"),

  // Email
  emailProvider: (read("EMAIL_PROVIDER") ?? "log").toLowerCase(),
  emailApiKey: read("EMAIL_API_KEY"),
  emailFrom: read("EMAIL_FROM"),
  adminNotifyEmail: read("ADMIN_NOTIFY_EMAIL"),

  // Storage
  storage: {
    driver: (read("STORAGE_DRIVER") ?? "local").toLowerCase(),
    // Local driver only: folder for uploads (relative to the app or absolute). In Docker, point it at a mounted volume shared with the dashboard.
    localDir: read("LOCAL_UPLOAD_DIR") ?? "public/uploads",
    endpoint: read("STORAGE_ENDPOINT"), region: read("STORAGE_REGION") ?? "auto", bucket: read("STORAGE_BUCKET"),
    accessKey: read("STORAGE_ACCESS_KEY"), secretKey: read("STORAGE_SECRET_KEY"), publicUrl: read("STORAGE_PUBLIC_URL"),
  },

  whatsappNumber: read("WHATSAPP_BUSINESS_NUMBER"),
  turnstileSecret: read("TURNSTILE_SECRET_KEY"),
};

function list(name: string, fallback: string): string[] {
  return (read(name) ?? fallback).split(",").map((s) => s.trim().toUpperCase()).filter(Boolean);
}

export function requireAuthSecret(): string {
  if (!env.authSecret || env.authSecret.length < 32) {
    if (env.isProd) throw new Error("AUTH_SECRET must be set (≥32 chars) in production");
    return "dev-only-insecure-secret-change-me-0000000000";
  }
  return env.authSecret;
}
