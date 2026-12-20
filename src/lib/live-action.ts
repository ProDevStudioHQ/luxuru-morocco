import { unstable_isUnrecognizedActionError as isOldPage } from "next/navigation";

/** The shop's actions that a page opened before a deploy may still need. The server side is src/app/api/action/route.ts. */
export type ActionName =
  | "addToCartAction" | "updateQuantityAction" | "applyCouponAction" | "toggleWishlistAction" | "setCurrencyAction"
  | "subscribeNewsletter" | "submitContact" | "submitQuote" | "submitReviewAction" | "estimateShippingAction" | "recentlyViewedAction"
  | "loginAction" | "registerAction" | "forgotPasswordAction" | "resetPasswordAction" | "updateProfileAction" | "saveAddressAction" | "requestReturnAction"
  | "requestLookupCode" | "verifyLookupCode" | "applyForTrade" | "requestTradeQuote"
  | "quoteCheckoutAction" | "placeOrderAction" | "saveCheckoutContactAction" | "requestShippingQuoteAction" | "orderStatusAction" | "retryPaymentAction";

let outdated = false;
/** True once this page turned out to be older than the server. */
export const pageIsOutdated = () => outdated;

/**
 * Server Actions get new ids with every build, so a page left open during a deploy cannot call them any more.
 * The server then refuses before running anything, which makes it safe to send the same call to its fixed address.
 */
export function live<A extends unknown[], R>(name: ActionName, action: (...args: A) => Promise<R>) {
  return async (...args: A): Promise<R> => {
    try {
      return await action(...args);
    } catch (e) {
      if (!isOldPage(e)) throw e;
      outdated = true;
      const form = args.find((a) => a instanceof FormData);
      const res = await fetch(`/api/action?name=${name}`, form ? { method: "POST", body: form } : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(args) });
      if (!res.ok) throw new Error(`Action failed (${res.status})`);
      const a = (await res.json()) as { to?: string; result?: R };
      if (!a.to) return a.result as R;
      location.assign(a.to);
      return new Promise<R>(() => {});
    }
  };
}
