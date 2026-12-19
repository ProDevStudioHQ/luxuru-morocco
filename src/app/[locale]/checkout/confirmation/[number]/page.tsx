import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { carrierLabel } from "@/lib/services/shipping/engine";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { sha256 } from "@/lib/security/tokens";
import { getCurrentUser } from "@/lib/auth/session";
import { fmt, intlLocale, isLocale, lp, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { formatMoney, convertMinor, decimalsFor } from "@/lib/money";
import { countryName } from "@/lib/countries";
import { ConfirmationStatus } from "@/components/checkout/ConfirmationStatus";
import { Icon } from "@/components/ui/Icon";

export async function generateMetadata({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  // Title shows only the order number (no customer data); never indexed.
  return { title: /^[A-Z0-9-]{6,40}$/i.test(number) ? number.toUpperCase() : undefined, robots: { index: false, follow: false } };
}
export const dynamic = "force-dynamic";

export default async function ConfirmationPage({ params, searchParams }: { params: Promise<{ locale: string; number: string }>; searchParams: Promise<{ t?: string }> }) {
  const { locale: raw, number } = await params;
  const { t } = await searchParams;
  if (!isLocale(raw)) notFound();
  const locale = raw as Locale;
  const order = await db.order.findUnique({ where: { number: number.slice(0, 40) }, include: { items: true, shipments: true } });
  const user = await getCurrentUser();
  if (!order || !((t && order.accessTokenHash === sha256(t)) || (user && order.userId === user.id))) notFound();
  const d = await getDictionary(locale);
  const c = d.checkout;
  const rate = Number(order.exchangeRate);
  const charge = (base: number) => formatMoney(convertMinor(base, rate, decimalsFor(order.baseCurrency), decimalsFor(order.chargeCurrency)), order.chargeCurrency, intlLocale(locale));
  const addr = order.shippingAddress as Record<string, string>;
  const breakdown = order.taxBreakdown as { estimatedOnDelivery?: { name: string; ratePercent: number }[] } | null;
  const paid = ["PAID", "PROCESSING", "SHIPPED", "DELIVERED"].includes(order.status);
  const msg = paid ? c.statusPaid : order.status === "AWAITING_TRANSFER" ? c.statusTransfer : order.status === "PAYMENT_FAILED" || order.status === "CANCELLED" ? c.statusFailed : c.statusPending;

  return (
    <div className="container-lm py-14 sm:py-20">
      <div className="mx-auto max-w-3xl text-center">
        <span className={`mx-auto flex size-14 items-center justify-center rounded-full ${paid ? "bg-primary text-on-primary" : "border border-gold text-gold"}`}><Icon name={paid ? "check" : "clock"} size={24} /></span>
        <p className="eyebrow mt-6">{fmt(c.orderNumber, { number: order.number })}</p>
        <h1 className="h1 mt-3">{c.confirmationTitle}</h1>
        <p className="mx-auto mt-4 max-w-xl text-muted" role="status" aria-live="polite">{msg}</p>
        <p className="mt-3 inline-flex rounded-full bg-sand px-3 py-1 text-sm font-semibold">{d.status[order.status]}</p>
        <ConfirmationStatus number={order.number} token={t} status={order.status} />
      </div>

      {order.status === "AWAITING_TRANSFER" && env.bankTransfer.instructions && (
        <div className="mx-auto mt-10 max-w-3xl card p-6 text-sm whitespace-pre-line">{env.bankTransfer.instructions.replace("{reference}", order.number)}</div>
      )}

      <div className="mx-auto mt-14 grid max-w-5xl gap-10 lg:grid-cols-2">
        <section className="card p-6">
          <h2 className="font-serif text-2xl">{c.summary}</h2>
          <ul className="mt-4 divide-y divide-line">
            {order.items.map((i) => (
              <li key={i.id} className="flex gap-4 py-4 text-sm">
                <div className="frame relative aspect-[var(--card-ratio)] w-14 shrink-0">{i.imageUrl && <Image src={i.imageUrl} alt="" fill sizes="56px" className="object-cover" />}</div>
                <div className="flex-1"><p>{i.name}</p>{i.variantTitle && <p className="text-xs text-muted">{i.variantTitle}</p>}<p className="text-xs text-muted">× {i.quantity}</p></div>
                <p>{charge(i.total)}</p>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
            <div className="flex justify-between"><dt>{d.cart.subtotal}</dt><dd>{charge(order.subtotal)}</dd></div>
            {order.discountTotal > 0 && <div className="flex justify-between"><dt>{d.cart.discount}</dt><dd>−{charge(order.discountTotal)}</dd></div>}
            <div className="flex justify-between"><dt>{d.cart.shipping} · {order.shippingMethod}</dt><dd>{order.shippingTotal ? charge(order.shippingTotal) : c.free}</dd></div>
            {order.taxTotal + order.dutiesTotal > 0 && <div className="flex justify-between"><dt>{d.cart.taxes}</dt><dd>{charge(order.taxTotal + order.dutiesTotal)}</dd></div>}
            <div className="flex justify-between border-t border-line pt-3 text-base font-medium"><dt>{d.cart.total}</dt><dd>{formatMoney(order.chargeAmount, order.chargeCurrency, intlLocale(locale))}</dd></div>
          </dl>
          <p className="mt-4 text-xs text-muted">
            {order.incoterm === "DDP" ? c.dutiesIncluded : fmt(c.dutiesNotIncludedBody, { country: countryName(order.shippingCountry, locale) })}
            {breakdown?.estimatedOnDelivery?.length ? ` (${breakdown.estimatedOnDelivery.map((l) => `${l.name} ${l.ratePercent}%`).join(", ")})` : ""}
          </p>
        </section>
        <section className="space-y-8">
          <div>
            <h2 className="eyebrow">{c.steps.address}</h2>
            <address className="mt-3 text-sm not-italic leading-relaxed">
              {addr.firstName} {addr.lastName}<br />{addr.company && <>{addr.company}<br /></>}{addr.line1}<br />{addr.line2 && <>{addr.line2}<br /></>}
              {addr.postalCode} {addr.city}{addr.region ? `, ${addr.region}` : ""}<br />{countryName(addr.country, locale)}<br /><span dir="ltr">{addr.phone}</span>
            </address>
          </div>
          {order.shippingMinDays != null && order.shippingMaxDays != null && <div><h2 className="eyebrow">{c.steps.method}</h2><p className="mt-3 text-sm">{order.shippingMethod} · {fmt(c.deliveryDays, { min: order.shippingMinDays, max: order.shippingMaxDays })}</p></div>}
          {order.shipments.length > 0 && (
            <div>
              <h2 className="eyebrow">{d.account.tracking}</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {order.shipments.map((s) => <li key={s.id}>{carrierLabel(s.carrier)} · {s.trackingNumber ?? "—"} {s.trackingUrl && <a href={s.trackingUrl} target="_blank" rel="noopener noreferrer" className="link ms-2">{d.account.tracking}</a>}</li>)}
              </ul>
            </div>
          )}
          <Link href={lp(locale, "/shop")} className="btn-outline">{d.cart.continueShopping}</Link>
        </section>
      </div>
    </div>
  );
}
