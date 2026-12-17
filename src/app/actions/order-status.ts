"use server";

import { db } from "@/lib/db";
import { sha256 } from "@/lib/security/tokens";
import { getCurrentUser } from "@/lib/auth/session";
import { rateLimit } from "@/lib/security/rate-limit";
import { ipKey } from "@/lib/security/request";
import { reconcileOrder } from "@/lib/services/reconcile";

/** Polled by the confirmation page. Requires the guest access token or the owning account. */
export async function orderStatusAction(number: string, token?: string): Promise<string | null> {
  if (!rateLimit(await ipKey("order-status"), 60, 60_000).ok) return null;
  const order = await db.order.findUnique({ where: { number: String(number).slice(0, 40) } });
  if (!order) return null;
  const user = await getCurrentUser();
  const allowed = (token && order.accessTokenHash === sha256(token)) || (user && order.userId === user.id);
  if (!allowed) return null;
  await reconcileOrder(order);
  return (await db.order.findUnique({ where: { id: order.id }, select: { status: true } }))?.status ?? null;
}

import { startPayment } from "@/lib/services/orders";

/** Restart payment for an unpaid order (same amount, same provider; stock is still reserved). */
export async function retryPaymentAction(number: string, token?: string): Promise<{ kind: "redirect"; url: string } | { kind: "form"; action: string; fields: Record<string, string> } | null> {
  if (!rateLimit(await ipKey("retry-pay"), 10, 600_000).ok) return null;
  const order = await db.order.findUnique({ where: { number: String(number).slice(0, 40) } });
  if (!order) return null;
  const user = await getCurrentUser();
  const allowed = (token && order.accessTokenHash === sha256(token)) || (user && order.userId === user.id);
  if (!allowed || !["PENDING_PAYMENT", "PAYMENT_FAILED"].includes(order.status)) return null;
  const updated = await db.order.update({ where: { id: order.id }, data: { status: "PENDING_PAYMENT" } });
  const start = await startPayment(updated);
  if (start.kind === "redirect") return { kind: "redirect", url: start.url };
  if (start.kind === "form") return { kind: "form", action: start.action, fields: start.fields };
  return null;
}
