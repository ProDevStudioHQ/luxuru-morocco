import Link from "next/link";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { formatMoney } from "@/lib/money";
import { countryName } from "@/lib/countries";
import { dailyRevenue, range, salesMetrics, shippingPerformance } from "@/lib/admin/metrics";
import { PageHeader, Section, Stat, Table, Td, one, type SP } from "@/components/admin/ui";
import { RevenueBars } from "@/components/admin/RevenueBars";

export const metadata = { title: "Analytics" };

export default async function Analytics({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { from, to, days } = range({ from: one(sp.from), to: one(sp.to), days: one(sp.days) });
  const [m, daily, ship, events, searches] = await Promise.all([
    salesMetrics(from, to), dailyRevenue(from, to), shippingPerformance(from, to),
    db.analyticsEvent.groupBy({ by: ["type"], where: { createdAt: { gte: from, lt: to } }, _count: true }),
    db.analyticsEvent.findMany({ where: { type: "search", createdAt: { gte: from, lt: to } }, select: { meta: true }, take: 2000, orderBy: { createdAt: "desc" } }),
  ]);
  const money = (v: number) => formatMoney(v, env.baseCurrency);
  const ev = (t: string) => events.find((e) => e.type === t)?._count ?? 0;
  const terms = new Map<string, number>();
  for (const s of searches) { const q = String((s.meta as { q?: string } | null)?.q ?? "").toLowerCase().trim(); if (q) terms.set(q, (terms.get(q) ?? 0) + 1); }
  const topTerms = [...terms.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);

  return (
    <>
      <PageHeader title="Analytics" intro={<>Confirmed purchases only (one per order). Behaviour events are recorded only for visitors who accepted analytics cookies. {from.toISOString().slice(0, 10)} → {new Date(to.getTime() - 1).toISOString().slice(0, 10)}</>}
        actions={[7, 30, 90, 365].map((d) => <Link key={d} href={`/admin/analytics?days=${d}`} className={`btn-sm ${d === days && !one(sp.from) ? "btn-primary" : "btn-outline"}`}>{d} days</Link>)} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Revenue" value={money(m.revenue)} />
        <Stat label="Orders" value={m.orders} />
        <Stat label="Average order value" value={money(m.aov)} />
        <Stat label="Conversion rate" value={m.conversion === null ? "—" : `${(m.conversion * 100).toFixed(2)}%`} hint={`${m.sessions} consented sessions`} />
        <Stat label="Checkouts started" value={m.checkouts} />
        <Stat label="Payment failures" value={m.failedPayments} />
        <Stat label="Abandoned carts" value={m.abandonedCarts} hint={`${m.recoveredCarts} recovered after reminder`} />
        <Stat label="Refunds" value={m.refunds} />
      </div>
      <Section title="Revenue per day" className="mt-6"><RevenueBars data={daily} format={money} /></Section>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Section title="Top products">
          <Table head={["Product", "Units", "Revenue"]} empty={!m.topProducts.length}>
            {m.topProducts.map((p) => <tr key={`${p.productId}-${p.name}`}><Td>{p.productId ? <Link className="hover:underline" href={`/admin/products/${p.productId}`}>{p.name}</Link> : p.name}</Td><Td>{p.quantity}</Td><Td>{money(p.revenue)}</Td></tr>)}
          </Table>
        </Section>
        <Section title="Customer countries">
          <Table head={["Country", "Orders", "Revenue"]} empty={!m.byCountry.length}>
            {m.byCountry.map((c) => <tr key={c.country}><Td>{countryName(c.country)}</Td><Td>{c.orders}</Td><Td>{money(c.revenue)}</Td></tr>)}
          </Table>
        </Section>
        <Section title="Funnel events">
          <Table head={["Event", "Count"]}>
            {["product_view", "collection_view", "search", "add_to_cart", "remove_from_cart", "checkout_started", "purchase", "payment_failed", "newsletter_subscribe"].map((t) => <tr key={t}><Td>{t.replace(/_/g, " ")}</Td><Td>{ev(t)}</Td></tr>)}
          </Table>
        </Section>
        <Section title="Shipping performance">
          <Table head={["Carrier", "Delivered", "Avg. transit (days)", "Exceptions"]} empty={!ship.length}>
            {ship.map((s) => <tr key={s.carrier}><Td>{s.carrier}</Td><Td>{s.delivered}</Td><Td>{s.avgDays.toFixed(1)}</Td><Td>{s.exceptions}</Td></tr>)}
          </Table>
        </Section>
        <Section title="Top searches">
          <Table head={["Term", "Searches"]} empty={!topTerms.length}>
            {topTerms.map(([t, n]) => <tr key={t}><Td>{t}</Td><Td>{n}</Td></tr>)}
          </Table>
        </Section>
      </div>
    </>
  );
}
