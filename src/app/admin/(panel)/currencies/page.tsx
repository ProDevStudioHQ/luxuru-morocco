import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { olderThan } from "@/lib/admin/metrics";
import { Check, Field, Flash, PageHeader, Pill, Section, Table, Td, one, type SP } from "@/components/admin/ui";
import { Submit } from "@/components/admin/client";
import { refreshRatesAction, saveCurrency } from "../../_actions/cms";

export const metadata = { title: "Currencies" };

export default async function Currencies({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const list = await db.currency.findMany({ orderBy: [{ sortOrder: "asc" }, { code: "asc" }] });
  const stale = list.filter((c) => c.enabled && c.code !== env.baseCurrency && olderThan(c.rateUpdatedAt, 3));
  return (
    <>
      <PageHeader title="Currencies" intro={<>Base (accounting) currency: <strong>{env.baseCurrency}</strong> (env <code>BASE_CURRENCY</code>). Other currencies are for <em>display</em> only; customers are charged in a currency the payment provider supports, which checkout states before payment. Rate source: <code>{env.currencyProvider}</code>.</>}
        actions={<form action={refreshRatesAction}><Submit className="btn-primary btn-sm">Refresh rates now</Submit></form>} />
      <Flash sp={{ ok: one(sp.ok), err: one(sp.err) }} />
      {stale.length > 0 && <p className="notice-warn mb-6">Rates older than 3 days or missing: {stale.map((c) => c.code).join(", ")}. Currencies without a rate are hidden from customers. Schedule the <code>/api/cron/rates</code> job daily.</p>}
      <Table head={["Currency", "Decimals", "Rate (per 1 " + env.baseCurrency + ")", "Updated", "Status", ""]} empty={!list.length}>
        {list.map((c) => (
          <tr key={c.code}>
            <Td><strong className="font-medium">{c.code}</strong> <span className="text-muted">{c.name}</span></Td>
            <Td>{c.decimals}</Td>
            <Td>{c.code === env.baseCurrency ? "1 (base)" : c.rate?.toString() ?? <span className="text-danger">none</span>}</Td>
            <Td className="text-xs">{c.rateUpdatedAt?.toISOString().slice(0, 16).replace("T", " ") ?? "—"}{c.rateSource && <p className="text-muted">{c.rateSource}</p>}</Td>
            <Td>{c.enabled ? <Pill tone="ok">Shown</Pill> : <Pill>Hidden</Pill>}</Td>
            <Td>
              <details><summary className="link cursor-pointer text-xs">Edit</summary>
                <form action={saveCurrency} className="mt-3 grid w-72 gap-2">
                  <input type="hidden" name="code" value={c.code} />
                  <Field label="Name" name="name" defaultValue={c.name} />
                  <Field label="Decimals" name="decimals" type="number" min={0} max={3} defaultValue={c.decimals} />
                  <Field label="Sort" name="sortOrder" type="number" defaultValue={c.sortOrder} />
                  <Check label="Offer to customers" name="enabled" defaultChecked={c.enabled} />
                  <Submit className="btn-outline btn-sm">Save</Submit>
                </form>
              </details>
            </Td>
          </tr>
        ))}
      </Table>
      <Section title="Add currency" className="mt-6">
        <form action={saveCurrency} className="grid gap-3 sm:grid-cols-5 sm:items-end">
          <Field label="ISO code" name="code" maxLength={3} required /><Field label="Name" name="name" /><Field label="Decimals" name="decimals" type="number" defaultValue={2} />
          <div className="pb-2"><Check label="Offer to customers" name="enabled" defaultChecked /></div><Submit className="btn-primary btn-sm">Add</Submit>
        </form>
      </Section>
    </>
  );
}
