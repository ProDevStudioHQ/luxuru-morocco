import Link from "next/link";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { countryName } from "@/lib/countries";
import { orderWhere, ORDER_STATUSES } from "@/lib/admin/orders-query";
import { Area, Flash, PageHeader, Pager, Pill, Select, Table, Td, one, type SP } from "@/components/admin/ui";
import { Submit } from "@/components/admin/client";
import { updateQuote, updateReturn } from "../../_actions/orders";

export const metadata = { title: "Orders" };
const PER = 40;
const tone = (s: string) => (["PAID", "PROCESSING"].includes(s) ? "warn" : ["SHIPPED", "DELIVERED"].includes(s) ? "ok" : ["CANCELLED", "PAYMENT_FAILED", "REFUNDED"].includes(s) ? "bad" : "neutral") as "ok" | "warn" | "bad" | "neutral";

export default async function OrdersAdmin({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const tab = one(sp.tab) || "orders";
  const f = { q: one(sp.q), status: one(sp.status), country: one(sp.country), from: one(sp.from), to: one(sp.to) };
  const page = Math.max(1, Number(one(sp.page)) || 1);
  const tabs = [["orders", "Orders"], ["quotes", "Quotation requests"], ["returns", "Return requests"]] as const;
  const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]);

  return (
    <>
      <PageHeader title="Orders" intro="Amounts shown in the base currency; the charged currency is on each order." actions={tab === "orders" && <a className="btn-outline btn-sm" href={`/admin/export/orders?${qs}`}>Export CSV</a>} />
      <Flash sp={{ ok: one(sp.ok), err: one(sp.err) }} />
      <nav className="mb-6 flex gap-2 border-b border-line" aria-label="Order views">
        {tabs.map(([k, l]) => <Link key={k} href={`/admin/orders?tab=${k}`} aria-current={tab === k ? "page" : undefined} className={`-mb-px border-b-2 px-4 py-2.5 text-sm ${tab === k ? "border-accent" : "border-transparent text-muted"}`}>{l}</Link>)}
      </nav>
      {tab === "orders" && <OrdersTab f={f} page={page} qs={qs} />}
      {tab === "quotes" && <QuotesTab />}
      {tab === "returns" && <ReturnsTab />}
    </>
  );
}

async function OrdersTab({ f, page, qs }: { f: Record<string, string>; page: number; qs: URLSearchParams }) {
  const where = orderWhere(f);
  const [rows, total, countries] = await Promise.all([
    db.order.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PER, take: PER, include: { _count: { select: { items: true } } } }),
    db.order.count({ where }),
    db.order.groupBy({ by: ["shippingCountry"], _count: true, orderBy: { shippingCountry: "asc" } }),
  ]);
  return (
    <>
      <form className="mb-5 flex flex-wrap gap-3" role="search">
        <input type="hidden" name="tab" value="orders" />
        <input name="q" defaultValue={f.q} placeholder="Order number or email" className="input max-w-xs" aria-label="Search" />
        <select name="status" defaultValue={f.status} className="input w-auto" aria-label="Status"><option value="">All statuses</option>{ORDER_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
        <select name="country" defaultValue={f.country} className="input w-auto" aria-label="Country"><option value="">All countries</option>{countries.map((c) => <option key={c.shippingCountry} value={c.shippingCountry}>{countryName(c.shippingCountry)} ({c._count})</option>)}</select>
        <input type="date" name="from" defaultValue={f.from} className="input w-auto" aria-label="From date" />
        <input type="date" name="to" defaultValue={f.to} className="input w-auto" aria-label="To date" />
        <button className="btn-outline btn-sm">Filter</button>
      </form>
      <p className="mb-3 text-sm text-muted">{total} order(s)</p>
      <Table head={["Order", "Date", "Customer", "Destination", "Total", "Charged", "Status"]} empty={!rows.length}>
        {rows.map((o) => (
          <tr key={o.id}>
            <Td><Link href={`/admin/orders/${o.id}`} className="font-medium hover:underline">{o.number}</Link><p className="text-xs text-muted">{o._count.items} item(s) · {o.paymentProvider ?? "—"}</p></Td>
            <Td className="whitespace-nowrap">{o.createdAt.toISOString().slice(0, 16).replace("T", " ")}</Td>
            <Td>{o.email}</Td>
            <Td>{countryName(o.shippingCountry)} <span className="text-xs text-muted">{o.incoterm}</span></Td>
            <Td>{formatMoney(o.total, o.baseCurrency)}</Td>
            <Td>{formatMoney(o.chargeAmount, o.chargeCurrency)}</Td>
            <Td><Pill tone={tone(o.status)}>{o.status.replace(/_/g, " ")}</Pill></Td>
          </tr>
        ))}
      </Table>
      <Pager page={page} pages={Math.ceil(total / PER)} href={(p) => `/admin/orders?tab=orders&${qs}&page=${p}`} />
    </>
  );
}

async function QuotesTab() {
  const rows = await db.quoteRequest.findMany({ orderBy: [{ status: "asc" }, { createdAt: "desc" }], take: 200, include: { product: { include: { translations: { where: { locale: "en" } } } } } });
  if (!rows.length) return <p className="text-sm text-muted">No quotation requests yet.</p>;
  return (
    <div className="space-y-4">
      {rows.map((q) => (
        <details key={q.id} className="rounded-sm border border-line bg-white" open={q.status === "NEW"}>
          <summary className="flex cursor-pointer flex-wrap items-center gap-3 px-5 py-3 text-sm">
            <Pill tone={q.status === "NEW" ? "warn" : "neutral"}>{q.status}</Pill><strong className="font-medium">{q.type === "SHIPPING" ? "Shipping quote" : q.type === "TRADE" ? "Trade project (B2B)" : "Custom piece"}</strong>
            <span>{q.name} · {q.email}</span><span className="text-muted">{countryName(q.country)} · {q.createdAt.toISOString().slice(0, 10)}</span>
          </summary>
          <div className="grid gap-6 border-t border-line p-5 text-sm md:grid-cols-2">
            <div className="space-y-2">
              {q.product && <p><span className="text-muted">Product:</span> {q.product.translations[0]?.name ?? q.product.slug}</p>}
              {q.phone && <p><span className="text-muted">Phone:</span> {q.phone}</p>}
              {Object.entries((q.options ?? {}) as Record<string, unknown>).map(([k, v]) => <p key={k}><span className="text-muted">{k}:</span> {typeof v === "object" ? JSON.stringify(v) : String(v)}</p>)}
              <p className="whitespace-pre-line rounded-sm bg-ivory p-3">{q.message}</p>
              <a className="link" href={`mailto:${q.email}?subject=${encodeURIComponent("Your quotation request")}`}>Reply by email</a>
            </div>
            <form action={updateQuote} className="grid gap-3">
              <input type="hidden" name="id" value={q.id} />
              <Select label="Status" name="status" defaultValue={q.status} options={["NEW", "QUOTED", "ACCEPTED", "DECLINED", "CLOSED"].map((s) => [s, s] as [string, string])} />
              <Area label="Reply to the customer (price, lead time, conditions)" name="customerReply" defaultValue={q.customerReply ?? ""} help={q.userId ? "Shown in the customer’s account under My quotes. Also reply by email if they need it now." : "Sent without an account: this customer cannot see replies on the site — reply by email."} />
              <Area label="Internal note (never shown to the customer)" name="adminNote" defaultValue={q.adminNote ?? ""} />
              <Submit className="btn-primary btn-sm justify-self-start">Save</Submit>
            </form>
          </div>
        </details>
      ))}
    </div>
  );
}

async function ReturnsTab() {
  const rows = await db.returnRequest.findMany({ orderBy: [{ status: "asc" }, { createdAt: "desc" }], take: 200, include: { order: { select: { id: true, number: true, email: true } } } });
  if (!rows.length) return <p className="text-sm text-muted">No return requests yet.</p>;
  return (
    <div className="space-y-4">
      {rows.map((r) => (
        <div key={r.id} className="grid gap-6 rounded-sm border border-line bg-white p-5 text-sm md:grid-cols-2">
          <div className="space-y-2">
            <p><Pill tone={r.status === "REQUESTED" ? "warn" : "neutral"}>{r.status}</Pill> <Link className="link ms-2" href={`/admin/orders/${r.order.id}`}>{r.order.number}</Link> · {r.order.email}</p>
            <ul className="list-disc ps-5">{(r.items as { name: string; quantity: number; sku?: string }[]).map((i, k) => <li key={k}>{i.name} × {i.quantity} {i.sku && <span className="text-muted">({i.sku})</span>}</li>)}</ul>
            <p className="whitespace-pre-line rounded-sm bg-ivory p-3">{r.reason}</p>
          </div>
          <form action={updateReturn} className="grid gap-3">
            <input type="hidden" name="id" value={r.id} />
            <Select label="Status" name="status" defaultValue={r.status} options={["REQUESTED", "APPROVED", "REJECTED", "RECEIVED", "REFUNDED"].map((s) => [s, s] as [string, string])} help="Refunds themselves are issued from the order page." />
            <Area label="Note shown to the customer" name="adminNote" defaultValue={r.adminNote ?? ""} />
            <Submit className="btn-primary btn-sm justify-self-start">Save</Submit>
          </form>
        </div>
      ))}
    </div>
  );
}
