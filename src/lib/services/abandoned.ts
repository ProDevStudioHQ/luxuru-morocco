import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { isLocale } from "@/lib/i18n/config";
import { getSetting } from "./settings";
import { sendEmail } from "./email";

/**
 * Sends ONE reminder per cart, only when the shopper explicitly opted in at checkout
 * (Cart.recoveryConsent) and did not complete the order.
 */
export async function sendAbandonedCartReminders(): Promise<number> {
  const { abandonedCartHours } = await getSetting("store");
  const cutoff = new Date(Date.now() - abandonedCartHours * 3600e3);
  const carts = await db.cart.findMany({
    where: { recoveryConsent: true, email: { not: null }, recoveryEmailedAt: null, convertedOrderId: null, updatedAt: { lt: cutoff, gt: new Date(Date.now() - 14 * 864e5) }, items: { some: {} } },
    include: { user: { select: { locale: true } } },
    take: 100,
  });
  let sent = 0;
  for (const c of carts) {
    const locale = isLocale(c.user?.locale) ? c.user!.locale as "en" | "fr" | "ar" : "en";
    const r = await sendEmail(c.email!, "abandonedCart", locale, { url: `${env.siteUrl}/${locale}/cart`, unsubscribeNote: "" });
    await db.cart.update({ where: { id: c.id }, data: { recoveryEmailedAt: new Date() } });
    if (r.sent) sent++;
  }
  return sent;
}
