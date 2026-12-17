import type { Order, Payment } from "@prisma/client";

export type PaymentProviderId = "cmi" | "stripe" | "paypal" | "bank_transfer";

export type PaymentStart =
  | { kind: "redirect"; url: string; providerRef: string }
  | { kind: "form"; action: string; fields: Record<string, string>; providerRef: string }
  | { kind: "instructions"; providerRef: string };

export type RefundOutcome = { status: "SUCCEEDED" | "PENDING" | "FAILED" | "MANUAL_REQUIRED"; providerRef?: string; message?: string };

export interface PaymentProvider {
  id: PaymentProviderId;
  /** Customer-facing name */
  label: string;
  /** Currencies this merchant account can actually be charged in (from configuration). */
  currencies: string[];
  isConfigured(): boolean;
  /** Missing configuration keys, for the admin Payments screen. */
  missing(): string[];
  /** Create the payment server-side. Never marks anything as paid. */
  start(order: Order, urls: { returnUrl: string; cancelUrl: string; callbackUrl: string }): Promise<PaymentStart>;
  refund?(payment: Payment, amount: number): Promise<RefundOutcome>;
}

export class PaymentConfigError extends Error {}
