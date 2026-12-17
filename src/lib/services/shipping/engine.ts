import { env } from "@/lib/env";
import type { ShippingRate, ShippingZone } from "@prisma/client";
import { db } from "@/lib/db";
import { getSetting } from "@/lib/services/settings";
import { carrierRates, type Package } from "./carriers";

/** One unit of a product to ship. */
export type ShipItem = {
  productId: string;
  quantity: number;
  weightKg: number | null; // packed weight preferred
  lengthCm: number | null; widthCm: number | null; heightCm: number | null;
  packagesCount: number;
  isFragile: boolean; isOversized: boolean;
  valueBase: number; // unit price, base minor
};

export type ShippingOption = {
  rateId: string; name: string; carrier: string | null; price: number; // base minor
  minDays: number | null; maxDays: number | null; insured: boolean; isDemo: boolean; source: "zone" | "carrier";
};

export type ShippingQuote =
  | { status: "ok"; zone: Pick<ShippingZone, "id" | "name" | "incoterm">; options: ShippingOption[]; chargeableWeightKg: number; packages: Package[] }
  | { status: "quote_required"; zone: Pick<ShippingZone, "id" | "name" | "incoterm">; reason: "oversized" | "no_weight" | "quote_only" }
  | { status: "no_rates"; zone: Pick<ShippingZone, "id" | "name" | "incoterm"> }
  | { status: "no_zone" }
  | { status: "restricted" };

/** Volumetric divisor used by express carriers (cm³/kg). */
export const VOLUMETRIC_DIVISOR = 5000;

export function buildPackages(items: ShipItem[]): { packages: Package[]; missingWeight: boolean } {
  const packages: Package[] = [];
  let missingWeight = false;
  for (const it of items) {
    if (it.weightKg == null) missingWeight = true;
    for (let u = 0; u < it.quantity; u++) {
      const n = Math.max(1, it.packagesCount);
      for (let p = 0; p < n; p++) {
        packages.push({
          weightKg: (it.weightKg ?? 0) / n,
          lengthCm: it.lengthCm ?? undefined, widthCm: it.widthCm ?? undefined, heightCm: it.heightCm ?? undefined,
          fragile: it.isFragile, valueBase: Math.round(it.valueBase / n),
        });
      }
    }
  }
  return { packages, missingWeight };
}

export function chargeableWeight(packages: Package[]): number {
  return packages.reduce((sum, p) => {
    const vol = p.lengthCm && p.widthCm && p.heightCm ? (p.lengthCm * p.widthCm * p.heightCm) / VOLUMETRIC_DIVISOR : 0;
    return sum + Math.max(p.weightKg, vol);
  }, 0);
}

/** Pure price computation for a configured zone rate. Returns null if the rate does not apply. */
export function priceForRate(rate: Pick<ShippingRate, "method" | "price" | "pricePerKg" | "minWeightKg" | "maxWeightKg" | "freeOverSubtotal">, weightKg: number, subtotalBase: number, missingWeight: boolean): number | null {
  const min = Number(rate.minWeightKg ?? 0);
  const max = rate.maxWeightKg == null ? null : Number(rate.maxWeightKg);
  let price: number;
  if (rate.method === "FLAT") {
    if (!missingWeight && (weightKg < min || (max !== null && weightKg > max))) return null;
    price = rate.price;
  } else if (rate.method === "WEIGHT_BASED") {
    if (missingWeight) return null; // never guess a weight
    if (weightKg < min || (max !== null && weightKg > max)) return null;
    price = rate.price + Math.ceil(Math.max(0, weightKg - min)) * rate.pricePerKg;
  } else return null;
  if (rate.freeOverSubtotal != null && subtotalBase >= rate.freeOverSubtotal) price = 0;
  return price;
}

export async function findZone(country: string) {
  const zones = await db.shippingZone.findMany({ where: { isActive: true }, include: { rates: { where: { isActive: true }, orderBy: { sortOrder: "asc" } } }, orderBy: { sortOrder: "asc" } });
  return zones.find((z) => z.countries.includes(country)) ?? zones.find((z) => z.countries.includes("*")) ?? null;
}

export async function quoteShipping(input: { country: string; postalCode?: string; city?: string; items: ShipItem[]; subtotalBase: number }): Promise<ShippingQuote> {
  const store = await getSetting("store");
  if (store.restrictedCountries.includes(input.country)) return { status: "restricted" };
  const zone = await findZone(input.country);
  if (!zone) return { status: "no_zone" };
  const zoneInfo = { id: zone.id, name: zone.name, incoterm: zone.incoterm };

  const { packages, missingWeight } = buildPackages(input.items);
  const weight = chargeableWeight(packages);
  const hasOversized = input.items.some((i) => i.isOversized);
  const hasFragile = input.items.some((i) => i.isFragile);

  const options: ShippingOption[] = [];
  for (const r of zone.rates) {
    if (hasOversized && !r.allowsOversized) continue;
    if (hasFragile && !r.allowsFragile) continue;
    if (r.method === "CARRIER_API") {
      if (missingWeight) continue;
      const live = await carrierRates({ carrier: r.carrier, country: input.country, postalCode: input.postalCode, city: input.city, packages });
      for (const l of live) options.push({ rateId: `${r.id}:${l.serviceCode}`, name: l.name, carrier: r.carrier, price: l.priceBase, minDays: l.days, maxDays: l.days, insured: r.insuranceIncluded, isDemo: false, source: "carrier" });
      continue;
    }
    if (r.method === "QUOTE_ONLY") continue;
    // Seeded demo prices are never offered to real customers in production.
    if (r.isDemo && !env.demoPurchasable) continue;
    const price = priceForRate(r, weight, input.subtotalBase, missingWeight);
    if (price === null) continue;
    options.push({ rateId: r.id, name: r.name, carrier: r.carrier, price, minDays: r.minDays, maxDays: r.maxDays, insured: r.insuranceIncluded, isDemo: r.isDemo, source: "zone" });
  }

  if (options.length) return { status: "ok", zone: zoneInfo, options: options.sort((a, b) => a.price - b.price), chargeableWeightKg: Math.round(weight * 100) / 100, packages };
  if (hasOversized) return { status: "quote_required", zone: zoneInfo, reason: "oversized" };
  if (missingWeight && zone.rates.some((r) => r.method === "WEIGHT_BASED" || r.method === "CARRIER_API")) return { status: "quote_required", zone: zoneInfo, reason: "no_weight" };
  if (zone.rates.some((r) => r.method === "QUOTE_ONLY")) return { status: "quote_required", zone: zoneInfo, reason: "quote_only" };
  return { status: "no_rates", zone: zoneInfo };
}

/** Re-resolve a previously offered option server-side (never trust the client's price). */
export async function resolveOption(quote: ShippingQuote, rateId: string | undefined): Promise<ShippingOption | null> {
  if (quote.status !== "ok" || !rateId) return null;
  return quote.options.find((o) => o.rateId === rateId) ?? null;
}

const CARRIER_NAMES: Record<string, string> = { dhl: "DHL Express", fedex: "FedEx", ups: "UPS", aramex: "Aramex", amana: "Amana (Poste Maroc)", "poste maroc": "Poste Maroc" };
/** Customer-facing carrier name ("dhl" → "DHL Express"); unknown values are shown as entered. */
export function carrierLabel(carrier: string | null | undefined): string {
  const c = (carrier ?? "").trim();
  return CARRIER_NAMES[c.toLowerCase()] ?? c;
}

export function trackingUrl(carrier: string | null | undefined, tracking: string): string | null {
  const t = encodeURIComponent(tracking);
  switch ((carrier ?? "").toLowerCase()) {
    case "dhl": return `https://www.dhl.com/global-en/home/tracking/tracking-express.html?tracking-id=${t}`;
    case "fedex": return `https://www.fedex.com/fedextrack/?trknbr=${t}`;
    case "ups": return `https://www.ups.com/track?tracknum=${t}`;
    case "aramex": return `https://www.aramex.com/track/results?ShipmentNumber=${t}`;
    case "amana": case "poste maroc": return `https://www.poste.ma/fr/suivi?code=${t}`;
    default: return null;
  }
}
