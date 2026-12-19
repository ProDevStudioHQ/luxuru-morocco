import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { isLocale, lp, intlLocale, fmt, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { requireUser } from "@/lib/auth/session";
import { formatMoney, convertMinor, decimalsFor } from "@/lib/money";
import { countryName } from "@/lib/countries";
import { carrierLabel, trackingUrl } from "@/lib/services/shipping/engine";
import { ReturnForm } from "@/components/account/Forms";

export default async function AccountOrderPage({ params }: { params: Promise<{ locale: string; number: string }> }) {
  const { locale: raw, number } = await params;
  if (!isLocale(raw)) notFound();
  const locale = raw as Locale;
  const user = await requireUser(locale);
  const order = await db.order.findFirst({ where: { number: number.slice(0, 40), userId: user.id },
    include: { items: true, shipments: { orderBy: { createdAt: "asc" } }, payments: { orderBy: { createdAt: "desc" }, take: 1 }, returnRequests: { orderBy: { createdAt: "desc" } } } });
  if (!order) notFound();
  const d = await getDictionary(locale);
  const a = d.account, c = d.checkout, k = d.cart;
  const rate = Number(order.exchangeRate);
  const money = (v: number) => formatMoney(convertMinor(v, rate, decimalsFor(order.baseCurrency), decimalsFor(order.chargeCurrency)), order.chargeCurrency, intlLocale(locale));
  const df = new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: "medium" });
  const addr = order.shippingAddress as Record<string, string>;
  const canReturn = (order.status === "SHIPPED" || order.status === "DELIVERED") && !order.returnRequests.some((r) => r.status === "REQUESTED" || r.status === "APPROVED");
  const rows: [string, number][] = [[k.subtotal, order.subtotal], ...(order.discountTotal ? [[k.discount, -order.discountTotal] as [string, number]] : []), [k.shipping, order.shippingTotal], ...(order.taxTotal ? [[k.taxes, order.taxTotal] as [string, number]] : []), ...(order.dutiesTotal ? [[c.steps.duties, order.dutiesTotal] as [string, number]] : [])];

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div><Link href={lp(locale, "/account")} className="link-quiet text-sm">← {a.orders}</Link><h2 className="h3 mt-2" dir="ltr">{fmt(c.orderNumber, { number: order.number })}</h2><p className="text-sm text-muted">{df.format(order.createdAt)}</p></div>
        <span className="badge">{d.status[order.status]}</span>
      </div>

      <section className="card p-6">
        <ul className="divide-y divide-line">
          {order.items.map((i) => (
            <li key={i.id} className="flex gap-4 py-4 text-sm">
              <div className="frame relative aspect-[var(--card-ratio)] w-16 shrink-0">{i.imageUrl && <Image src={i.imageUrl} alt="" fill sizes="64px" className="object-cover" />}</div>
              <div className="flex-1"><p>{i.name}</p>{i.variantTitle && <p className="text-xs text-muted">{i.variantTitle}</p>}<p className="text-xs text-muted" dir="ltr">{i.sku} · × {i.quantity}</p></div>
              <p>{money(i.total)}</p>
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
          {rows.map(([k, v]) => <div key={k} className="flex justify-between"><dt className="text-muted">{k}</dt><dd>{money(v)}</dd></div>)}
          <div className="flex justify-between border-t border-line pt-3 font-medium"><dt>{k.total}</dt><dd>{money(order.total)}</dd></div>
        </dl>
        {order.taxDisclosure && <p className="help mt-4">{order.taxDisclosure}</p>}
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="card p-6 text-sm">
          <h3 className="eyebrow mb-3">{c.steps.address}</h3>
          <address className="not-italic leading-relaxed">{addr.firstName} {addr.lastName}<br />{addr.line1}{addr.line2 ? <><br />{addr.line2}</> : null}<br />{[addr.postalCode, addr.city, addr.region].filter(Boolean).join(" ")}<br />{countryName(addr.country, locale)}</address>
        </section>
        <section className="card p-6 text-sm">
          <h3 className="eyebrow mb-3">{a.payment}</h3>
          <p>{order.paymentProvider ?? "—"} · {order.chargeCurrency}</p>
          {order.payments[0] && <p className="text-muted">{order.payments[0].status}</p>}
          {order.paidAt && <p className="text-muted">{df.format(order.paidAt)}</p>}
        </section>
      </div>

      <section>
        <h3 className="eyebrow mb-3">{a.tracking}</h3>
        {order.shipments.length === 0 ? <p className="text-sm text-muted">—</p> : (
          <ul className="space-y-3">
            {order.shipments.map((s) => {
              const url = s.trackingUrl ?? (s.trackingNumber ? trackingUrl(s.carrier, s.trackingNumber) : null);
              return (
                <li key={s.id} className="card flex flex-wrap items-center justify-between gap-3 p-5 text-sm">
                  <span><strong className="font-medium">{carrierLabel(s.carrier)}</strong>{s.service ? ` · ${s.service}` : ""} <span dir="ltr" className="text-muted">{s.trackingNumber}</span></span>
                  <span className="flex items-center gap-4"><span className="text-muted">{s.status}</span>{url && <a href={url} target="_blank" rel="noopener noreferrer" className="link-arrow">{a.tracking}</a>}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {order.returnRequests.length > 0 && (
        <section><h3 className="eyebrow mb-3">{a.returns}</h3>
          <ul className="space-y-2 text-sm">{order.returnRequests.map((r) => <li key={r.id} className="card p-4">{df.format(r.createdAt)} — {r.status}{r.adminNote ? ` · ${r.adminNote}` : ""}</li>)}</ul>
        </section>
      )}
      {canReturn && (
        <section className="card p-6"><h3 className="eyebrow mb-4">{a.returns}</h3>
          <ReturnForm orderId={order.id} items={order.items.map((i) => ({ id: i.id, name: i.name, quantity: i.quantity }))} />
        </section>
      )}
    </div>
  );
}
