import type { TaxRule } from "@prisma/client";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { decimalsFor, toMajorString } from "@/lib/money";
import { countryName } from "@/lib/countries";
import { Check, Field, Flash, PageHeader, Pill, Section, Select, Table, Td, one, type SP } from "@/components/admin/ui";
import { Submit } from "@/components/admin/client";
import { deleteTaxRule, saveTaxRule } from "../../_actions/commerce";

export const metadata = { title: "Taxes & Customs" };
const d = decimalsFor(env.baseCurrency);
const m = (v: number | null | undefined) => (v === null || v === undefined ? "" : toMajorString(v, d));

function RuleForm({ r }: { r?: TaxRule }) {
  return (
    <form action={saveTaxRule} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {r && <input type="hidden" name="id" value={r.id} />}
      <Field label="Country (ISO)" name="country" defaultValue={r?.country ?? ""} maxLength={2} required />
      <Field label="Region (optional)" name="region" defaultValue={r?.region ?? ""} help="e.g. US state code" />
      <Field label="Name shown to customer" name="name" defaultValue={r?.name ?? ""} required />
      <Select label="Kind" name="kind" defaultValue={r?.kind ?? "VAT"} options={[["VAT", "VAT"], ["GST", "GST"], ["SALES_TAX", "Sales tax"], ["IMPORT_DUTY", "Import duty"], ["CUSTOMS_FEE", "Customs / clearance fee"]]} />
      <Field label="Rate (%)" name="ratePercent" inputMode="decimal" defaultValue={r?.ratePercent.toString() ?? ""} />
      <Field label={`Fixed amount (${env.baseCurrency})`} name="fixedAmount" inputMode="decimal" defaultValue={m(r?.fixedAmount)} />
      <Field label="HS code prefix" name="hsCodePrefix" defaultValue={r?.hsCodePrefix ?? ""} help="Duties: only items whose HS code starts with this" />
      <Field label={`De minimis threshold (${env.baseCurrency})`} name="thresholdAmount" inputMode="decimal" defaultValue={m(r?.thresholdAmount)} help="Applies only above this goods value" />
      <Field label="Source (required)" name="source" defaultValue={r?.source ?? ""} required className="sm:col-span-2" help="Official tariff URL or customs adviser reference" />
      <Field label="Notes" name="notes" defaultValue={r?.notes ?? ""} className="sm:col-span-2" />
      <Check label="Also applies to shipping cost" name="appliesToShipping" defaultChecked={r?.appliesToShipping} />
      <Check label="Active" name="isActive" defaultChecked={r?.isActive ?? true} />
      <div className="lg:col-span-2"><Submit className="btn-primary btn-sm">{r ? "Save rule" : "Add rule"}</Submit></div>
    </form>
  );
}

export default async function Taxes({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const [rules, zones, missingHs] = await Promise.all([
    db.taxRule.findMany({ orderBy: [{ country: "asc" }, { kind: "asc" }] }),
    db.shippingZone.findMany({ where: { isActive: true }, select: { name: true, incoterm: true, countries: true } }),
    db.product.count({ where: { status: "PUBLISHED", hsCode: null } }),
  ]);
  const ddpCountries = zones.filter((z) => z.incoterm === "DDP").flatMap((z) => z.countries).filter((c) => c !== "*");
  const ddpWithout = ddpCountries.filter((c) => !rules.some((r) => r.country === c && r.isActive));
  return (
    <>
      <PageHeader title="Taxes & Customs" intro={<>
        No tax or duty rate is built in. Each rule you add must come from an official source or your customs adviser.
        For destinations without rules, checkout tells the customer that import charges are unknown and payable on delivery.
        Tax provider: <code>{env.taxProvider}</code>.</>} />
      <Flash sp={{ ok: one(sp.ok), err: one(sp.err) }} />
      {ddpWithout.length > 0 && <p className="notice-warn mb-4">DDP zones include countries without any active rule: {ddpWithout.join(", ")}. Those orders will show “charges could not be calculated”.</p>}
      {missingHs > 0 && <p className="notice-warn mb-4">{missingHs} published product(s) have no HS code. Duty rules filtered by HS prefix will not apply to them, and customs documents will be incomplete.</p>}
      <Section title="How it is applied">
        <ul className="list-disc space-y-1 ps-5 text-sm text-muted">
          <li>Morocco (domestic): sales taxes from rules for MA are included and collected.</li>
          <li>DDP zones: duties are computed first, then VAT/GST on goods + duties (+ shipping where ticked); all are collected at checkout.</li>
          <li>DAP zones: the same computation is shown as an estimate only; nothing is collected and the customer is told the carrier may charge on delivery.</li>
          <li>Each order stores its HS codes, country of origin and the tax breakdown shown to the customer.</li>
        </ul>
      </Section>
      <div className="mt-6">
        <Table head={["Country", "Rule", "Rate", "Conditions", "Source", ""]} empty={!rules.length}>
          {rules.map((r) => (
            <tr key={r.id}>
              <Td>{countryName(r.country)}{r.region && ` · ${r.region}`}</Td>
              <Td>{r.name} <span className="text-xs text-muted">{r.kind}</span> {!r.isActive && <Pill tone="bad">Off</Pill>}</Td>
              <Td>{r.ratePercent.toString()}%{r.fixedAmount ? ` + ${m(r.fixedAmount)} ${env.baseCurrency}` : ""}</Td>
              <Td className="text-xs">{r.hsCodePrefix && `HS ${r.hsCodePrefix}* `}{r.thresholdAmount && `> ${m(r.thresholdAmount)} `}{r.appliesToShipping && "incl. shipping"}</Td>
              <Td className="max-w-56 break-all text-xs">{r.source}</Td>
              <Td>
                <details><summary className="link cursor-pointer text-xs">Edit</summary><div className="mt-3 w-[min(80vw,900px)]"><RuleForm r={r} /></div></details>
                <form action={deleteTaxRule}><input type="hidden" name="id" value={r.id} /><Submit className="text-xs text-danger underline" confirm="Delete rule?">Delete</Submit></form>
              </Td>
            </tr>
          ))}
        </Table>
      </div>
      <Section title="Add rule" className="mt-6"><RuleForm /></Section>
    </>
  );
}
