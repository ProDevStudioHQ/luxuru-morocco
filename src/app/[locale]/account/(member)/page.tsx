import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { isLocale, lp, intlLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { requireUser } from "@/lib/auth/session";
import { formatMoney, convertMinor, decimalsFor } from "@/lib/money";

export default async function OrdersPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale = raw as Locale;
  const user = await requireUser(locale);
  const d = await getDictionary(locale);
  const a = d.account;
  const orders = await db.order.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 100,
    select: { id: true, number: true, createdAt: true, status: true, total: true, baseCurrency: true, chargeCurrency: true, exchangeRate: true, _count: { select: { items: true } } } });
  const df = new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: "medium" });
  return (
    <section>
      <h2 className="h3 mb-6">{a.orders}</h2>
      {orders.length === 0 ? (
        <div className="card p-8 text-center"><p className="text-muted">{a.noOrders}</p><Link href={lp(locale, "/shop")} className="btn-primary mt-6">{d.common.explore}</Link></div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead><tr className="border-b border-line text-start text-xs uppercase tracking-[0.12em] text-muted">
              <th className="py-3 text-start font-medium">{a.order}</th><th className="py-3 text-start font-medium">{a.date}</th>
              <th className="py-3 text-start font-medium">{a.status}</th><th className="py-3 text-end font-medium">{a.total}</th><th className="py-3"><span className="sr-only">{a.viewOrder}</span></th>
            </tr></thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="border-b border-line">
                  <td className="py-4 font-medium" dir="ltr">{o.number}</td>
                  <td className="py-4 text-muted">{df.format(o.createdAt)}</td>
                  <td className="py-4">{d.status[o.status]}</td>
                  <td className="py-4 text-end">{formatMoney(convertMinor(o.total, Number(o.exchangeRate), decimalsFor(o.baseCurrency), decimalsFor(o.chargeCurrency)), o.chargeCurrency, intlLocale(locale))}</td>
                  <td className="py-4 text-end"><Link href={lp(locale, `/account/orders/${o.number}`)} className="link-arrow">{a.viewOrder}</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
