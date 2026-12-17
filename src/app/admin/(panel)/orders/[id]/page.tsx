import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { decimalsFor, formatMoney, toMajorString } from "@/lib/money";
import { countryName } from "@/lib/countries";
import { Area, Check, Field, Flash, PageHeader, Pill, Section, Select, Table, Td, one, type SP } from "@/components/admin/ui";
import { Submit } from "@/components/admin/client";
import { addShipment, confirmBankTransfer, editShipment, refund, setOrderStatus } from "../../../_actions/orders";

export const metadata = { title: "Order" };
const SHIP = ["PENDING", "LABEL_CREATED", "IN_TRANSIT", "OUT_FOR_DELIVERY", "DELIVERED", "EXCEPTION", "RETURNED"];

function Addr({ a }: { a: Record<string, string> | null }) {
  if (!a) return <p className="text-muted">Same as shipping</p>;
  return <address className="not-italic leading-relaxed">{a.firstName} {a.lastName}{a.company && <><br />{a.company}</>}<br />{a.line1}{a.line2 && <><br />{a.line2}</>}<br />{[a.postalCode, a.city, a.region].filter(Boolean).join(" ")}<br />{countryName(a.country)}{a.phone && <><br />{a.phone}</>}</address>;
}

export default async function OrderAdmin({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const { id } = await params;
  const sp = await searchParams;
  const o = await db.order.findUnique({ where: { id }, include: { items: true, payments: { include: { refunds: true }, orderBy: { createdAt: "asc" } }, shipments: { orderBy: { createdAt: "asc" } }, user: { select: { id: true, email: true } }, returnRequests: true } });
  if (!o) notFound();
  const logs = await db.auditLog.findMany({ where: { entity: "Order", entityId: id }, orderBy: { createdAt: "desc" }, take: 50 });
  const b = (v: number) => formatMoney(v, o.baseCurrency);
  type TL = { name: string; ratePercent: number; amount: number };
  const tax = o.taxBreakdown as { collected?: TL[]; estimatedOnDelivery?: TL[]; calculable?: boolean } | null;
  const shippable = ["PAID", "PROCESSING", "SHIPPED"].includes(o.status);
  const refundable = o.payments.filter((p) => p.status === "SUCCEEDED" || p.status === "PARTIALLY_REFUNDED");
  const totalWeight = o.items.reduce((s, i) => s + Number(i.weightKg ?? 0) * i.quantity, 0);

  return (
    <>
      <PageHeader title={`Order ${o.number}`} intro={<>{o.createdAt.toISOString().replace("T", " ").slice(0, 16)} UTC · <Pill>{o.status.replace(/_/g, " ")}</Pill> · {o.locale.toUpperCase()}</>}
        actions={<Link href="/admin/orders" className="btn-outline btn-sm">All orders</Link>} />
      <Flash sp={{ ok: one(sp.ok), err: one(sp.err) }} />

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <Section title="Items">
            <Table head={["Item", "SKU", "HS / origin", "Qty", "Unit", "Total"]}>
              {o.items.map((i) => (
                <tr key={i.id}>
                  <Td>{i.productId ? <Link className="hover:underline" href={`/admin/products/${i.productId}`}>{i.name}</Link> : i.name}{i.variantTitle && <p className="text-xs text-muted">{i.variantTitle}</p>}</Td>
                  <Td>{i.sku}</Td><Td>{i.hsCode ?? <span className="text-danger">missing</span>} / {i.countryOfOrigin ?? "—"}</Td>
                  <Td>{i.quantity}</Td><Td>{b(i.unitPrice)}</Td><Td>{b(i.total)}</Td>
                </tr>
              ))}
            </Table>
            <dl className="mt-4 ms-auto max-w-sm space-y-1 text-sm">
              {[["Subtotal", o.subtotal], ["Discount", -o.discountTotal], ["Shipping", o.shippingTotal], ["Taxes collected", o.taxTotal], ["Duties collected", o.dutiesTotal]].map(([k, v]) => <div key={k as string} className="flex justify-between"><dt className="text-muted">{k}</dt><dd>{b(v as number)}</dd></div>)}
              <div className="flex justify-between border-t border-line pt-2 font-medium"><dt>Total ({o.baseCurrency})</dt><dd>{b(o.total)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Charged</dt><dd>{formatMoney(o.chargeAmount, o.chargeCurrency)} <span className="text-xs text-muted">@ {Number(o.exchangeRate)}</span></dd></div>
            </dl>
            {o.couponCode && <p className="mt-2 text-sm">Coupon: <strong>{o.couponCode}</strong></p>}
          </Section>

          <Section title="Duties & taxes">
            <p className="text-sm"><Pill tone={o.incoterm === "DDP" ? "ok" : "warn"}>{o.incoterm}</Pill> {o.taxDisclosure}</p>
            {tax?.collected?.length ? <ul className="mt-3 text-sm">{tax.collected.map((l, k) => <li key={k}>Collected — {l.name} ({l.ratePercent}%): {b(l.amount)}</li>)}</ul> : null}
            {tax?.estimatedOnDelivery?.length ? <ul className="mt-2 text-sm text-muted">{tax.estimatedOnDelivery.map((l, k) => <li key={k}>Estimate, payable by recipient — {l.name} ({l.ratePercent}%): {b(l.amount)}</li>)}</ul> : null}
            {tax && tax.calculable === false && <p className="mt-2 text-sm text-warning">No tax/duty rules were configured for this destination at checkout; the customer was told charges are unknown.</p>}
          </Section>

          <Section title="Shipments" aside={<span className="text-xs text-muted">Declared weight ≈ {totalWeight.toFixed(1)} kg · {o.shippingMethod ?? "—"}</span>}>
            {o.shipments.map((s) => (
              <form key={s.id} action={editShipment} className="mb-4 grid gap-3 rounded-sm border border-line p-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
                <input type="hidden" name="orderId" value={o.id} /><input type="hidden" name="shipmentId" value={s.id} />
                <Field label="Carrier" name="carrier" defaultValue={s.carrier} />
                <Field label="Tracking number" name="trackingNumber" defaultValue={s.trackingNumber ?? ""} />
                <Select label="Status" name="status" defaultValue={s.status} options={SHIP.map((x) => [x, x.replace(/_/g, " ")] as [string, string])} />
                <Check label="Email the customer" name="notify" defaultChecked />
                <Submit className="btn-outline btn-sm">Update</Submit>
                {s.trackingUrl && <a className="link text-xs sm:col-span-2" href={s.trackingUrl} target="_blank" rel="noopener noreferrer">Carrier tracking ↗</a>}
              </form>
            ))}
            {shippable ? (
              <form action={addShipment} className="grid gap-3 rounded-sm bg-ivory p-4 sm:grid-cols-2 lg:grid-cols-4">
                <input type="hidden" name="orderId" value={o.id} />
                <Select label="Carrier" name="carrier" options={[["dhl", "DHL Express"], ["fedex", "FedEx"], ["ups", "UPS"], ["aramex", "Aramex"], ["amana", "Amana (Poste Maroc)"], ["freight", "Freight / white glove"], ["other", "Other"]]} />
                <Field label="Service" name="service" />
                <Field label="Tracking number" name="trackingNumber" help="With a tracking number the order becomes “shipped” and the customer is emailed." />
                <Field label="Tracking URL (optional)" name="trackingUrl" type="url" />
                <Field label="Packages" name="packages" type="number" min={1} defaultValue={1} />
                <Field label={`Insured value (${o.baseCurrency})`} name="insuredValue" inputMode="decimal" />
                <div className="pt-6"><Check label="Insured" name="insured" /></div>
                <div className="pt-5"><Submit className="btn-primary btn-sm">Create shipment</Submit></div>
              </form>
            ) : <p className="text-sm text-muted">Shipments can be created once payment is confirmed.</p>}
            <p className="mt-3 text-xs text-muted">Carrier label purchase is not connected: create labels in the carrier portal (MyDHL+, FedEx Ship Manager, UPS) and record the tracking number here.</p>
          </Section>

          <Section title="Payments & refunds">
            {o.payments.length === 0 && <p className="text-sm text-muted">No payment recorded. Orders are marked paid only from verified provider events (or a staff-confirmed bank transfer).</p>}
            {o.payments.map((p) => (
              <div key={p.id} className="mb-4 rounded-sm border border-line p-4 text-sm">
                <p><strong className="font-medium">{p.provider}</strong> · {formatMoney(p.amount, p.currency)} · <Pill tone={p.status === "SUCCEEDED" ? "ok" : p.status === "FAILED" ? "bad" : "neutral"}>{p.status}</Pill></p>
                <p className="text-xs text-muted">Ref {p.providerRef} · {p.createdAt.toISOString().slice(0, 16).replace("T", " ")}{p.failureReason && ` · ${p.failureReason}`}</p>
                {p.refunds.map((r) => <p key={r.id} className="mt-1 text-xs">Refund {formatMoney(r.amount, r.currency)} — {r.status}{r.providerRef && ` (${r.providerRef})`}{r.reason && ` · ${r.reason}`}</p>)}
              </div>
            ))}
            {refundable.map((p) => {
              const done = p.refunds.filter((r) => r.status === "SUCCEEDED" || r.status === "PENDING").reduce((s, r) => s + r.amount, 0);
              return (
                <form key={p.id} action={refund} className="grid gap-3 rounded-sm bg-ivory p-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
                  <input type="hidden" name="orderId" value={o.id} /><input type="hidden" name="paymentId" value={p.id} />
                  <Field label={`Refund amount (${p.currency})`} name="amount" inputMode="decimal" defaultValue={toMajorString(p.amount - done, decimalsFor(p.currency))} required />
                  <Field label="Reason" name="reason" />
                  <Field label="Manual reference" name="manualReference" help="Only if refunded outside the API (e.g. CMI back-office, bank transfer)" />
                  <Submit className="btn-outline btn-sm text-danger" confirm="Issue this refund? It cannot be undone.">Refund via {p.provider}</Submit>
                </form>
              );
            })}
          </Section>
        </div>

        <div className="space-y-6">
          <Section title="Customer">
            <p className="text-sm">{o.email}{o.user && <> · <Link className="link" href={`/admin/customers?q=${encodeURIComponent(o.email)}`}>account</Link></>}</p>
            {o.phone && <p className="text-sm">{o.phone}</p>}
            {o.customerNote && <p className="mt-3 whitespace-pre-line rounded-sm bg-ivory p-3 text-sm">{o.customerNote}</p>}
            <h3 className="eyebrow mt-5 mb-2">Shipping address</h3><div className="text-sm"><Addr a={o.shippingAddress as Record<string, string>} /></div>
            <h3 className="eyebrow mt-5 mb-2">Billing address</h3><div className="text-sm"><Addr a={o.billingAddress as Record<string, string> | null} /></div>
          </Section>

          {o.status === "AWAITING_TRANSFER" && o.paymentProvider === "bank_transfer" && (
            <Section title="Bank transfer">
              <form action={confirmBankTransfer} className="grid gap-3">
                <input type="hidden" name="orderId" value={o.id} />
                <p className="text-sm">Expected: <strong>{formatMoney(o.chargeAmount, o.chargeCurrency)}</strong>, reference {o.number}.</p>
                <Field label="Bank statement reference" name="reference" required />
                <Check label="I have verified the funds on the bank account" name="confirm" />
                <Submit className="btn-primary btn-sm" confirm="Mark this order as paid?">Record transfer received</Submit>
              </form>
            </Section>
          )}

          <Section title="Status">
            <form action={setOrderStatus} className="grid gap-3">
              <input type="hidden" name="orderId" value={o.id} />
              <Select label="Change to" name="status" options={[["PROCESSING", "In preparation (paid orders)"], ["CANCELLED", "Cancel (unpaid orders; releases stock)"]]} />
              <Submit className="btn-outline btn-sm">Apply</Submit>
            </form>
          </Section>

          <Section title="History">
            <ol className="space-y-2 text-xs">
              {logs.map((l) => <li key={l.id}><span className="text-muted">{l.createdAt.toISOString().slice(0, 16).replace("T", " ")}</span> — {l.action}{l.data ? ` ${JSON.stringify(l.data).slice(0, 140)}` : ""}</li>)}
              <li><span className="text-muted">{o.createdAt.toISOString().slice(0, 16).replace("T", " ")}</span> — order created</li>
            </ol>
          </Section>
        </div>
      </div>
    </>
  );
}
