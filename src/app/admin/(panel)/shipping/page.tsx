import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { decimalsFor, formatMoney, toMajorString } from "@/lib/money";
import { carrierStatus } from "@/lib/services/shipping/carriers";
import { getSetting } from "@/lib/services/settings";
import { Area, Check, Field, Flash, PageHeader, Pill, Section, Select, one, type SP } from "@/components/admin/ui";
import { Submit } from "@/components/admin/client";
import type { ShippingRate } from "@prisma/client";
import { deleteRate, deleteZone, saveRate, saveRestricted, saveZone } from "../../_actions/commerce";

export const metadata = { title: "Shipping" };
const d = decimalsFor(env.baseCurrency);
const m = (v: number | null | undefined) => (v === null || v === undefined ? "" : toMajorString(v, d));

function RateForm({ zoneId, r }: { zoneId: string; r?: ShippingRate }) {
  return (
    <form action={saveRate} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
      <input type="hidden" name="zoneId" value={zoneId} />{r && <input type="hidden" name="id" value={r.id} />}
      <Field label="Name" name="name" defaultValue={r?.name ?? ""} required className="lg:col-span-2" />
      <Select label="Method" name="method" defaultValue={r?.method ?? "FLAT"} options={[["FLAT", "Flat price"], ["WEIGHT_BASED", "Weight based"], ["QUOTE_ONLY", "Manual quotation"], ["CARRIER_API", "Live carrier rate"]]} />
      <Select label="Carrier" name="carrier" defaultValue={r?.carrier ?? ""} options={[["", "—"], ["dhl", "DHL"], ["fedex", "FedEx"], ["ups", "UPS"], ["aramex", "Aramex"], ["amana", "Amana"], ["freight", "Freight"]]} />
      <Field label={`Price (${env.baseCurrency})`} name="price" inputMode="decimal" defaultValue={m(r?.price)} help="Flat, or base for weight-based" />
      <Field label={`Per kg (${env.baseCurrency})`} name="pricePerKg" inputMode="decimal" defaultValue={m(r?.pricePerKg)} />
      <Field label="Min kg" name="minWeightKg" inputMode="decimal" defaultValue={r?.minWeightKg.toString() ?? "0"} />
      <Field label="Max kg" name="maxWeightKg" inputMode="decimal" defaultValue={r?.maxWeightKg?.toString() ?? ""} />
      <Field label={`Free over (${env.baseCurrency})`} name="freeOverSubtotal" inputMode="decimal" defaultValue={m(r?.freeOverSubtotal)} />
      <Field label="Min days" name="minDays" type="number" defaultValue={r?.minDays ?? ""} />
      <Field label="Max days" name="maxDays" type="number" defaultValue={r?.maxDays ?? ""} />
      <Field label="Sort" name="sortOrder" type="number" defaultValue={r?.sortOrder ?? 0} />
      <div className="grid gap-2 sm:col-span-2 lg:col-span-4 lg:grid-cols-3">
        <Check label="Active" name="isActive" defaultChecked={r?.isActive ?? true} />
        <Check label="Accepts fragile items" name="allowsFragile" defaultChecked={r?.allowsFragile ?? true} />
        <Check label="Accepts oversized items" name="allowsOversized" defaultChecked={r?.allowsOversized} />
        <Check label="Insurance included" name="insuranceIncluded" defaultChecked={r?.insuranceIncluded} />
        <Check label="Free shipping intended (price 0)" name="confirmFree" />
      </div>
      <div className="flex items-end gap-2 lg:col-span-2"><Submit className="btn-primary btn-sm">{r ? "Save rate" : "Add rate"}</Submit></div>
    </form>
  );
}

export default async function Shipping({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const [zones, store] = await Promise.all([db.shippingZone.findMany({ orderBy: { sortOrder: "asc" }, include: { rates: { orderBy: { sortOrder: "asc" } } } }), getSetting("store")]);
  const carriers = carrierStatus();
  const demo = zones.flatMap((z) => z.rates).filter((r) => r.isDemo && r.isActive).length;
  return (
    <>
      <PageHeader title="Shipping" intro={<>Origin: Morocco ({env.originCity || "city not set"} {env.originPostalCode}). Zones are matched by destination country; <code>*</code> = rest of world. Customers never see invented prices: if no rate applies, checkout offers a quotation request.</>} />
      <Flash sp={{ ok: one(sp.ok), err: one(sp.err) }} />
      {demo > 0 && <p className="notice-warn mb-6">{demo} active rate(s) are seeded DEMO values. Replace them with your negotiated carrier prices (saving a rate here clears the demo flag) or deactivate them before launch.</p>}
      <div className="mb-6 grid gap-4 md:grid-cols-3">
        {Object.entries(carriers).map(([k, ok]) => <div key={k} className="card flex items-center justify-between p-4 text-sm"><span className="uppercase">{k} live rates</span><Pill tone={ok ? "ok" : "neutral"}>{ok ? "Connected" : "Not configured"}</Pill></div>)}
      </div>
      <div className="space-y-6">
        {zones.map((z) => (
          <Section key={z.id} title={z.name} aside={<span className="flex gap-2"><Pill tone={z.incoterm === "DDP" ? "ok" : "neutral"}>{z.incoterm}</Pill>{!z.isActive && <Pill tone="bad">Inactive</Pill>}</span>}>
            <details>
              <summary className="cursor-pointer text-sm text-muted">{z.countries.join(", ")} — edit zone</summary>
              <form action={saveZone} className="mt-4 grid gap-3 md:grid-cols-4">
                <input type="hidden" name="id" value={z.id} />
                <Field label="Name" name="name" defaultValue={z.name} />
                <Select label="Incoterm" name="incoterm" defaultValue={z.incoterm} options={[["DAP", "DAP — recipient pays import charges"], ["DDP", "DDP — collected at checkout"]]} help="DDP requires tax/duty rules for these countries." />
                <Field label="Sort" name="sortOrder" type="number" defaultValue={z.sortOrder} />
                <div className="pt-6"><Check label="Active" name="isActive" defaultChecked={z.isActive} /></div>
                <Area label="Countries (ISO codes)" name="countries" defaultValue={z.countries.join(", ")} className="md:col-span-4" />
                <div className="flex gap-3"><Submit className="btn-outline btn-sm">Save zone</Submit></div>
              </form>
              <form action={deleteZone} className="mt-2"><input type="hidden" name="id" value={z.id} /><Submit className="text-xs text-danger underline" confirm="Delete this zone and its rates?">Delete zone</Submit></form>
            </details>
            <div className="mt-5 space-y-3">
              {z.rates.map((r) => (
                <details key={r.id} className="rounded-sm border border-line">
                  <summary className="flex cursor-pointer flex-wrap items-center gap-3 px-4 py-3 text-sm">
                    <strong className="font-medium">{r.name}</strong><span className="text-muted">{r.method.replace("_", " ").toLowerCase()}{r.carrier && ` · ${r.carrier}`}</span>
                    {r.method === "FLAT" || r.method === "WEIGHT_BASED" ? <span>{formatMoney(r.price, env.baseCurrency)}{r.pricePerKg ? ` + ${formatMoney(r.pricePerKg, env.baseCurrency)}/kg` : ""}</span> : null}
                    {r.minDays !== null && <span className="text-muted">{r.minDays}–{r.maxDays} days</span>}
                    {r.isDemo && <Pill tone="warn">Demo</Pill>}{!r.isActive && <Pill tone="bad">Inactive</Pill>}
                  </summary>
                  <div className="border-t border-line p-4"><RateForm zoneId={z.id} r={r} />
                    <form action={deleteRate} className="mt-2"><input type="hidden" name="id" value={r.id} /><Submit className="text-xs text-danger underline" confirm="Delete this rate?">Delete rate</Submit></form>
                  </div>
                </details>
              ))}
              <details className="rounded-sm border border-dashed border-line"><summary className="cursor-pointer px-4 py-3 text-sm">+ Add rate</summary><div className="border-t border-line p-4"><RateForm zoneId={z.id} /></div></details>
            </div>
          </Section>
        ))}
        <Section title="New zone">
          <form action={saveZone} className="grid gap-3 md:grid-cols-4">
            <Field label="Name" name="name" required />
            <Select label="Incoterm" name="incoterm" options={[["DAP", "DAP"], ["DDP", "DDP"]]} />
            <Field label="Sort" name="sortOrder" type="number" defaultValue={0} />
            <div className="pt-6"><Check label="Active" name="isActive" defaultChecked /></div>
            <Area label="Countries (ISO codes, comma separated; * = rest of world)" name="countries" className="md:col-span-4" required />
            <div><Submit className="btn-primary btn-sm">Create zone</Submit></div>
          </form>
        </Section>
        <Section title="Restricted destinations">
          <form action={saveRestricted} className="grid gap-3">
            <Area label="Never ship to (ISO codes)" name="restricted" defaultValue={store.restrictedCountries.join(", ")} help="Checkout blocks these destinations (sanctions, carrier restrictions, business decisions)." />
            <div><Submit className="btn-outline btn-sm">Save</Submit></div>
          </form>
        </Section>
      </div>
    </>
  );
}
