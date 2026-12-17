import Link from "next/link";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { formatMoney } from "@/lib/money";
import { activeProviders } from "@/lib/services/payments";
import { emailStatus } from "@/lib/services/email";
import { getSetting } from "@/lib/services/settings";
import { dailyRevenue, range, salesMetrics } from "@/lib/admin/metrics";
import { PageHeader, Pill, Section, Stat } from "@/components/admin/ui";
import { RevenueBars } from "@/components/admin/RevenueBars";

export const metadata = { title: "Overview" };

export default async function Overview() {
  const { from, to } = range({ days: "30" });
  const [m, daily, toShip, transfers, quotes, returns, reviews, messages, lowStock, demoProducts, demoRates, legalReview, rates, brand, store] = await Promise.all([
    salesMetrics(from, to), dailyRevenue(from, to),
    db.order.count({ where: { status: { in: ["PAID", "PROCESSING"] } } }),
    db.order.count({ where: { status: "AWAITING_TRANSFER" } }),
    db.quoteRequest.count({ where: { status: "NEW" } }),
    db.returnRequest.count({ where: { status: "REQUESTED" } }),
    db.review.count({ where: { status: "PENDING" } }),
    db.contactMessage.count({ where: { status: "NEW" } }),
    getSetting("store").then((s) => db.productVariant.count({ where: { isActive: true, allowBackorder: false, stock: { lte: s.lowStockThreshold }, product: { status: "PUBLISHED" } } })),
    db.product.count({ where: { isDemo: true } }),
    db.shippingRate.count({ where: { isDemo: true, isActive: true } }),
    db.contentPage.count({ where: { needsReview: true } }),
    db.currency.count({ where: { enabled: true, rate: { not: null } } }),
    getSetting("brand"), getSetting("store"),
  ]);
  const money = (v: number) => formatMoney(v, env.baseCurrency);
  const payments = activeProviders();
  const email = emailStatus();

  const checks: [boolean, string, string][] = [
    [payments.length > 0, "Payment provider configured", "/admin/payments"],
    [email.configured, "Transactional email provider configured", "/admin/settings"],
    [demoProducts === 0, `Demo products removed (${demoProducts} left)`, "/admin/products"],
    [demoRates === 0, `Demo shipping rates replaced (${demoRates} active)`, "/admin/shipping"],
    [legalReview === 0, `Legal pages reviewed (${legalReview} pending)`, "/admin/content"],
    [!!brand.legalName && !!brand.address, "Legal company details entered", "/admin/settings"],
    [rates > 1, "Exchange rates loaded", "/admin/currencies"],
  ];

  return (
    <>
      <PageHeader title="Overview" intro="Last 30 days. Revenue includes only orders with a confirmed payment." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Revenue" value={money(m.revenue)} hint={`${m.orders} paid orders`} />
        <Stat label="Average order" value={money(m.aov)} />
        <Stat label="Conversion" value={m.conversion === null ? "—" : `${(m.conversion * 100).toFixed(1)}%`} hint="Paid orders ÷ consented sessions" />
        <Stat label="Payment failures" value={m.failedPayments} />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_380px]">
        <Section title="Revenue per day"><RevenueBars data={daily} format={money} /></Section>
        <Section title="To do">
          <ul className="divide-y divide-line text-sm">
            {([["Orders to ship", toShip, "/admin/orders?status=PAID"], ["Bank transfers to verify", transfers, "/admin/orders?status=AWAITING_TRANSFER"], ["Quotation requests", quotes, "/admin/orders?tab=quotes"], ["Return requests", returns, "/admin/orders?tab=returns"], ["Reviews to moderate", reviews, "/admin/reviews"], ["New messages", messages, "/admin/content?tab=messages"], ["Low-stock variants", lowStock, "/admin/inventory?low=1"]] as const).map(([l, n, href]) => (
              <li key={l}><Link href={href} className="flex min-h-11 items-center justify-between hover:text-accent"><span>{l}</span><Pill tone={n ? "warn" : "neutral"}>{n}</Pill></Link></li>
            ))}
          </ul>
        </Section>
      </div>
      <Section title="Launch readiness" className="mt-6">
        <ul className="grid gap-2 text-sm md:grid-cols-2">
          {checks.map(([ok, label, href]) => <li key={label}><Link href={href} className="flex items-center gap-3 hover:underline"><Pill tone={ok ? "ok" : "bad"}>{ok ? "Done" : "Open"}</Pill>{label}</Link></li>)}
        </ul>
        <p className="mt-4 text-xs text-muted">This list is a reminder, not a certification. See docs/LAUNCH_CHECKLIST.md for the full list.</p>
      </Section>
    </>
  );
}
