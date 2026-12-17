import { env } from "@/lib/env";
import type { PaymentProvider } from "./types";

/**
 * Bank transfer. The order waits in AWAITING_TRANSFER; an administrator marks it as
 * paid only after the funds are seen on the bank statement (recorded with a reference).
 */
export const bankTransferProvider: PaymentProvider = {
  id: "bank_transfer",
  label: "Bank transfer",
  currencies: env.bankTransfer.currency ? [env.bankTransfer.currency.toUpperCase()] : [env.baseCurrency],
  isConfigured: () => !!env.bankTransfer.instructions,
  missing: () => (env.bankTransfer.instructions ? [] : ["BANK_TRANSFER_INSTRUCTIONS"]),
  async start(order) {
    return { kind: "instructions", providerRef: `BT-${order.number}` };
  },
  async refund() {
    return { status: "MANUAL_REQUIRED", message: "Send the refund by bank transfer, then record it here." };
  },
};
