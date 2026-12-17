import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export const CLIENT_EVENTS = ["product_view", "collection_view", "search", "add_to_cart", "remove_from_cart", "checkout_started", "newsletter_subscribe"] as const;
export type ClientEvent = (typeof CLIENT_EVENTS)[number];
export type ServerEvent = ClientEvent | "purchase" | "payment_failed";

/**
 * First-party analytics. "purchase" is written only from verified payment events and is
 * unique per order (DB constraint), so purchases are never double-counted.
 */
export async function trackServer(e: { type: ServerEvent; sessionId?: string | null; userId?: string | null; productId?: string | null; orderId?: string | null; value?: number | null; currency?: string | null; country?: string | null; meta?: Record<string, unknown> }) {
  try {
    await db.analyticsEvent.create({
      data: { type: e.type, sessionId: e.sessionId ?? null, userId: e.userId ?? null, productId: e.productId ?? null, orderId: e.orderId ?? null, value: e.value ?? null, currency: e.currency ?? null, country: e.country ?? null, meta: (e.meta ?? undefined) as Prisma.InputJsonValue | undefined },
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") return; // duplicate purchase event
    console.error("[analytics]", err);
  }
}
