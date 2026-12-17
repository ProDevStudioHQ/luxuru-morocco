import { redirect, notFound } from "next/navigation";
import { db } from "@/lib/db";
import { isLocale } from "@/lib/i18n/config";
import { randomToken, sha256 } from "@/lib/security/tokens";
import { getCart } from "@/lib/services/cart";
import { getCurrentUser } from "@/lib/auth/session";

/**
 * Landing page after the payment provider redirects the customer back.
 * It does NOT mark anything as paid; it only routes to the confirmation page,
 * which shows the status confirmed by webhooks / server-side verification.
 * Access is granted to the browser whose cart produced the order, or the owning account.
 */
export default async function PaymentReturn({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ order?: string; cancelled?: string }> }) {
  const { locale } = await params;
  const { order: number } = await searchParams;
  if (!isLocale(locale) || !number) notFound();
  const order = await db.order.findUnique({ where: { number: number.slice(0, 40) } });
  if (!order) notFound();
  const [cart, user] = await Promise.all([getCart(), getCurrentUser()]);
  const owns = (cart && cart.convertedOrderId === order.id) || (user && order.userId === user.id);
  if (!owns) redirect(`/${locale}/track-order`);
  const token = randomToken(24);
  await db.order.update({ where: { id: order.id }, data: { accessTokenHash: sha256(token) } });
  redirect(`/${locale}/checkout/confirmation/${order.number}?t=${token}`);
}
