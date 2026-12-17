import type { Incoterm, TaxKind, TaxRule } from "@prisma/client";
import { db } from "@/lib/db";
import { env } from "@/lib/env";

export type TaxItem = { hsCode: string | null; valueBase: number; countryOfOrigin: string };
export type TaxLine = { ruleId: string; name: string; kind: TaxKind; ratePercent: number; amount: number };

export type TaxResult = {
  incoterm: Incoterm;
  /** Lines that are collected at checkout (DDP, or domestic sales taxes). */
  collected: TaxLine[];
  /** Lines computed for information only (DAP: payable on delivery). */
  estimatedOnDelivery: TaxLine[];
  taxTotal: number; // collected VAT/GST/sales tax, base minor
  dutiesTotal: number; // collected duties/fees, base minor
  /** false when no merchant-configured rules exist for the destination: the customer is told charges are unknown. */
  calculable: boolean;
  disclosure: "ddp" | "dap" | "dap_unknown" | "ddp_unknown" | "domestic";
};

const DUTY_KINDS: TaxKind[] = ["IMPORT_DUTY", "CUSTOMS_FEE"];

type RuleLike = Pick<TaxRule, "id" | "name" | "kind" | "ratePercent" | "fixedAmount" | "hsCodePrefix" | "thresholdAmount" | "appliesToShipping" | "region">;

/**
 * Pure calculation from merchant-entered rules. No universal or assumed rates.
 * Order: duties/customs fees first (on goods [+ shipping]), then VAT/GST/sales tax on goods + duties [+ shipping].
 */
export function applyRules(rules: RuleLike[], items: TaxItem[], shippingBase: number, region?: string): TaxLine[] {
  const goods = items.reduce((s, i) => s + i.valueBase, 0);
  const lines: TaxLine[] = [];
  const applicable = rules.filter((r) => !r.region || (region && r.region.toLowerCase() === region.toLowerCase()));
  const thresholdOk = (r: RuleLike) => r.thresholdAmount == null || goods > r.thresholdAmount;

  let dutySum = 0;
  for (const r of applicable.filter((r) => DUTY_KINDS.includes(r.kind) && thresholdOk(r))) {
    const scoped = r.hsCodePrefix ? items.filter((i) => i.hsCode?.replace(/\D/g, "").startsWith(r.hsCodePrefix!.replace(/\D/g, ""))) : items;
    if (!scoped.length) continue;
    const base = scoped.reduce((s, i) => s + i.valueBase, 0) + (r.appliesToShipping ? shippingBase : 0);
    const amount = Math.round((base * Number(r.ratePercent)) / 100) + (r.fixedAmount ?? 0);
    if (amount > 0) { lines.push({ ruleId: r.id, name: r.name, kind: r.kind, ratePercent: Number(r.ratePercent), amount }); dutySum += amount; }
  }
  for (const r of applicable.filter((r) => !DUTY_KINDS.includes(r.kind) && thresholdOk(r))) {
    const base = goods + dutySum + (r.appliesToShipping ? shippingBase : 0);
    const amount = Math.round((base * Number(r.ratePercent)) / 100) + (r.fixedAmount ?? 0);
    if (amount > 0) lines.push({ ruleId: r.id, name: r.name, kind: r.kind, ratePercent: Number(r.ratePercent), amount });
  }
  return lines;
}

export function summarise(lines: TaxLine[], incoterm: Incoterm, domestic: boolean, hasRules: boolean): TaxResult {
  // Domestic sales (destination = origin) are not imports: configured domestic taxes are always collected.
  const collect = domestic || incoterm === "DDP";
  const collected = collect ? lines : [];
  return {
    incoterm,
    collected,
    estimatedOnDelivery: collect ? [] : lines,
    taxTotal: collected.filter((l) => !DUTY_KINDS.includes(l.kind)).reduce((s, l) => s + l.amount, 0),
    dutiesTotal: collected.filter((l) => DUTY_KINDS.includes(l.kind)).reduce((s, l) => s + l.amount, 0),
    calculable: hasRules,
    disclosure: domestic ? "domestic" : incoterm === "DDP" ? (hasRules ? "ddp" : "ddp_unknown") : hasRules ? "dap" : "dap_unknown",
  };
}

/**
 * Provider interface. "rules" (merchant-configured TaxRule rows) is built in.
 * An external service (e.g. Zonos, Avalara, Easyship duties API) can be added by
 * implementing `calculate` and selecting it with TAX_PROVIDER. Until configured,
 * the rules engine is used and any gaps are disclosed to the customer.
 */
export interface TaxProvider { id: string; calculate(input: TaxInput): Promise<TaxResult> }
export type TaxInput = { country: string; region?: string; items: TaxItem[]; shippingBase: number; incoterm: Incoterm };

const rulesProvider: TaxProvider = {
  id: "rules",
  async calculate({ country, region, items, shippingBase, incoterm }) {
    const rules = await db.taxRule.findMany({ where: { country, isActive: true } });
    const lines = applyRules(rules, items, shippingBase, region);
    return summarise(lines, incoterm, country === "MA", rules.length > 0);
  },
};

export async function calculateTaxes(input: TaxInput): Promise<TaxResult> {
  if (env.taxProvider !== "rules") console.warn(`[tax] TAX_PROVIDER=${env.taxProvider} has no adapter yet; using merchant rules.`);
  return rulesProvider.calculate(input);
}
