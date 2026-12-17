import { env } from "@/lib/env";
import type { PaymentProvider, PaymentProviderId } from "./types";
import { cmiProvider } from "./cmi";
import { stripeProvider } from "./stripe";
import { paypalProvider } from "./paypal";
import { bankTransferProvider } from "./bank-transfer";

export const ALL_PROVIDERS: PaymentProvider[] = [cmiProvider, stripeProvider, paypalProvider, bankTransferProvider];

/** Providers enabled in PAYMENT_PROVIDERS *and* fully configured. */
export function activeProviders(): PaymentProvider[] {
  return ALL_PROVIDERS.filter((p) => env.paymentProviders.includes(p.id) && p.isConfigured());
}

export function getProvider(id: string): PaymentProvider | undefined {
  return activeProviders().find((p) => p.id === id);
}

export function providerById(id: string): PaymentProvider | undefined {
  return ALL_PROVIDERS.find((p) => p.id === id);
}

/**
 * Charge currency: the customer's display currency if the provider can charge it,
 * otherwise the base currency if supported, otherwise the provider's first currency.
 */
export function chargeCurrencyFor(provider: PaymentProvider, displayCurrency: string, available: string[]): string | null {
  const ok = (c: string) => provider.currencies.includes(c) && available.includes(c);
  if (ok(displayCurrency)) return displayCurrency;
  if (ok(env.baseCurrency)) return env.baseCurrency;
  return provider.currencies.find((c) => available.includes(c)) ?? null;
}

export type { PaymentProvider, PaymentProviderId };
