import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import type { ActionName } from "@/lib/live-action";
import { addToCartAction, applyCouponAction, setCurrencyAction, toggleWishlistAction, updateQuantityAction } from "@/app/actions/shop";
import { submitContact, submitQuote, subscribeNewsletter } from "@/app/actions/forms";
import { estimateShippingAction, recentlyViewedAction, submitReviewAction } from "@/app/actions/product";
import { forgotPasswordAction, loginAction, registerAction, requestReturnAction, resetPasswordAction, saveAddressAction, updateProfileAction } from "@/app/actions/auth";
import { requestLookupCode, verifyLookupCode } from "@/app/actions/track";
import { applyForTrade, requestTradeQuote } from "@/app/actions/trade";
import { placeOrderAction, quoteCheckoutAction, requestShippingQuoteAction, saveCheckoutContactAction } from "@/app/actions/checkout";
import { orderStatusAction, retryPaymentAction } from "@/app/actions/order-status";

// Arguments are whatever the browser sent, exactly as for a Server Action: each action validates and rate-limits itself.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = (...args: any[]) => Promise<unknown>;

const CALLS: Partial<Record<ActionName, Any>> = {
  addToCartAction, updateQuantityAction, applyCouponAction, toggleWishlistAction, setCurrencyAction, estimateShippingAction, recentlyViewedAction,
  quoteCheckoutAction, placeOrderAction, saveCheckoutContactAction, requestShippingQuoteAction, orderStatusAction, retryPaymentAction,
};
const FORMS: Partial<Record<ActionName, Any>> = {
  subscribeNewsletter, submitContact, submitQuote, submitReviewAction, loginAction, registerAction, forgotPasswordAction, resetPasswordAction,
  updateProfileAction, saveAddressAction, requestReturnAction, requestLookupCode, verifyLookupCode, applyForTrade, requestTradeQuote,
};
const MAX_BYTES = 12 * 1024 * 1024; // same as serverActions.bodySizeLimit
const find = (list: Partial<Record<string, Any>>, name: string) => (Object.hasOwn(list, name) ? list[name] : undefined);

/** Fixed address for the shop's actions, used by pages opened before a deploy (src/lib/live-action.ts). */
export async function POST(req: NextRequest) {
  // Same-origin check: stands in for the built-in Server Action CSRF protection.
  const origin = req.headers.get("origin");
  const allowed = new Set([req.headers.get("x-forwarded-host"), req.headers.get("host"), new URL(env.siteUrl).host].filter(Boolean));
  if (!origin || !URL.canParse(origin) || !allowed.has(new URL(origin).host)) return new NextResponse("Forbidden", { status: 403 });
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES) return new NextResponse("Too large", { status: 413 });

  const name = req.nextUrl.searchParams.get("name") ?? "";
  const form = find(FORMS, name), call = find(CALLS, name);
  let args: unknown[] | null = null;
  try {
    if (form) args = [{}, await req.formData()];
    else if (call) {
      const body: unknown = await req.json();
      // A left-out argument travels as null.
      if (Array.isArray(body)) args = body.map((x) => x ?? undefined);
    }
  } catch {}
  if (!args) return new NextResponse("Bad request", { status: 400 });

  try {
    return NextResponse.json({ result: await (form ?? call)!(...args) });
  } catch (e) {
    // redirect() in an action: "NEXT_REDIRECT;<type>;<url>;<status>;"
    const digest = String((e as { digest?: unknown })?.digest ?? "");
    if (digest.startsWith("NEXT_REDIRECT;")) return NextResponse.json({ to: digest.split(";").slice(2, -2).join(";") });
    console.error("[action]", name, e);
    return new NextResponse("Error", { status: 500 });
  }
}
