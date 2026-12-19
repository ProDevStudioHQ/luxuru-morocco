import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export const CLIENT_EVENTS = ["page_view", "page_time", "product_view", "collection_view", "search", "add_to_cart", "remove_from_cart", "checkout_started", "newsletter_subscribe"] as const;
export type ClientEvent = (typeof CLIENT_EVENTS)[number];
export type ServerEvent = ClientEvent | "purchase" | "payment_failed";

/** Address of a visited page without anything private: no query, and only the first part of personal pages. */
export function cleanPath(v: unknown): string | null {
  if (typeof v !== "string" || !v.startsWith("/")) return null;
  const p = v.split(/[?#]/)[0].slice(0, 200);
  return p.replace(/^\/(account|checkout|track-order|newsletter)(\/.*)?$/, "/$1");
}

const text = (v: unknown, max = 60) => (typeof v === "string" && v ? v.slice(0, max) : undefined);
/** Keeps only the known fields of visit events; null when the event is not usable. */
export function visitMeta(type: string, m: Record<string, unknown> | undefined): Record<string, unknown> | null {
  const path = cleanPath(m?.path);
  if (!path) return null;
  if (type === "page_time") { const s = Math.round(Number(m?.s)); return s >= 1 ? { path, s: Math.min(s, 1800) } : null; }
  return { path, locale: text(m?.locale, 5), v: text(m?.v, 40), device: text(m?.device, 10), tz: text(m?.tz), src: text(m?.src), camp: text(m?.camp) };
}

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
