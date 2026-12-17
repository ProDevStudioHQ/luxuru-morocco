import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { formatMoney } from "@/lib/money";
import { ALL_PROVIDERS } from "@/lib/services/payments";
import { PageHeader, Pill, Section, Table, Td } from "@/components/admin/ui";

export const metadata = { title: "Payments" };

const NOTES: Record<string, string> = {
  cmi: "Moroccan acquirer (via a Moroccan bank). Accepts international Visa/Mastercard; settles in MAD. Refunds are made in the CMI back-office, then recorded on the order.",
  stripe: "Only if the business has an entity in a Stripe-supported country (Morocco is not supported for direct onboarding at the time of writing). Verify eligibility before enabling.",
  paypal: "Requires a PayPal business account able to RECEIVE payments for this business. Check what your account can do before enabling.",
  bank_transfer: "Orders wait in “awaiting transfer” until staff confirm the funds on the bank statement.",
};
const WEBHOOKS: Record<string, string> = { stripe: "/api/webhooks/stripe", paypal: "/api/webhooks/paypal", cmi: "/api/payments/cmi/callback" };

export default async function Payments() {
  const [recent, events, failures] = await Promise.all([
    db.payment.findMany({ orderBy: { createdAt: "desc" }, take: 25, include: { order: { select: { id: true, number: true } } } }),
    db.webhookEvent.findMany({ orderBy: { receivedAt: "desc" }, take: 25, select: { id: true, provider: true, type: true, status: true, error: true, receivedAt: true } }),
    db.webhookEvent.count({ where: { status: "FAILED" } }),
  ]);
  return (
    <>
      <PageHeader title="Payments" intro={<>Provider credentials are read from server environment variables only (never stored in the database or shown here). Enabled list: <code>PAYMENT_PROVIDERS={env.paymentProviders.join(",") || "(empty)"}</code>. Base currency {env.baseCurrency}.</>} />
      <div className="grid gap-4 lg:grid-cols-2">
        {ALL_PROVIDERS.map((p) => {
          const enabled = env.paymentProviders.includes(p.id);
          const configured = p.isConfigured();
          const missing = p.missing();
          return (
            <Section key={p.id} title={p.label} aside={<Pill tone={enabled && configured ? "ok" : enabled ? "bad" : "neutral"}>{enabled && configured ? "Active" : enabled ? "Incomplete" : "Disabled"}</Pill>}>
              <p className="text-sm text-muted">{NOTES[p.id]}</p>
              <dl className="mt-4 space-y-1 text-sm">
                <div><dt className="inline text-muted">Charge currencies: </dt><dd className="inline">{p.currencies.join(", ") || "—"}</dd></div>
                {WEBHOOKS[p.id] && <div><dt className="inline text-muted">Webhook / callback URL: </dt><dd className="inline break-all"><code>{env.siteUrl}{WEBHOOKS[p.id]}</code></dd></div>}
                <div><dt className="inline text-muted">Refunds: </dt><dd className="inline">{p.refund ? "via API from the order page" : "manual (record reference on the order)"}</dd></div>
              </dl>
              {missing.length > 0 && <p className="notice-warn mt-4 text-sm">Missing: {missing.map((m) => <code key={m} className="me-2">{m}</code>)}</p>}
            </Section>
          );
        })}
      </div>
      <Section title="Recent payments" className="mt-6">
        <Table head={["When", "Order", "Provider", "Amount", "Status", "Reference"]} empty={!recent.length}>
          {recent.map((p) => <tr key={p.id}><Td>{p.createdAt.toISOString().slice(0, 16).replace("T", " ")}</Td><Td><a className="link" href={`/admin/orders/${p.order.id}`}>{p.order.number}</a></Td><Td>{p.provider}</Td><Td>{formatMoney(p.amount, p.currency)}</Td><Td><Pill tone={p.status === "SUCCEEDED" ? "ok" : p.status === "FAILED" ? "bad" : "neutral"}>{p.status}</Pill></Td><Td className="break-all text-xs">{p.providerRef}</Td></tr>)}
        </Table>
      </Section>
      <Section title="Webhook log" aside={failures ? <Pill tone="bad">{failures} failed</Pill> : undefined} className="mt-6">
        <Table head={["Received", "Provider", "Type", "Status", "Error"]} empty={!events.length}>
          {events.map((e) => <tr key={e.id}><Td>{e.receivedAt.toISOString().slice(0, 16).replace("T", " ")}</Td><Td>{e.provider}</Td><Td>{e.type}</Td><Td><Pill tone={e.status === "PROCESSED" ? "ok" : e.status === "FAILED" ? "bad" : "neutral"}>{e.status}</Pill></Td><Td className="text-xs">{e.error}</Td></tr>)}
        </Table>
      </Section>
    </>
  );
}
