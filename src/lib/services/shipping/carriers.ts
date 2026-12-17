import { env } from "@/lib/env";
import { db } from "@/lib/db";
import { convertMinor, decimalsFor } from "@/lib/money";

export type Package = { weightKg: number; lengthCm?: number; widthCm?: number; heightCm?: number; fragile: boolean; valueBase: number };
export type CarrierRate = { serviceCode: string; name: string; priceBase: number; days: number | null };

/**
 * Carrier adapter interface. Live rates are used only when the carrier is configured
 * with credentials. When it is not, the rate is skipped — prices are never invented.
 *
 * Implemented: DHL Express (MyDHL API /rates).
 * FedEx / UPS: add an adapter here with the same signature once API credentials exist.
 */
export async function carrierRates(input: { carrier: string | null; country: string; postalCode?: string; city?: string; packages: Package[] }): Promise<CarrierRate[]> {
  const c = (input.carrier ?? "").toLowerCase();
  try {
    if (c === "dhl") return await dhlRates(input);
  } catch (e) {
    console.error(`[shipping] ${c} rate request failed`, e);
  }
  return [];
}

export const carrierStatus = () => ({
  dhl: !!(env.dhl.apiKey && env.dhl.apiSecret && env.dhl.accountNumber && env.originCity),
  fedex: false,
  ups: false,
});

async function toBase(amount: number, currency: string): Promise<number | null> {
  const minor = Math.round(amount * 10 ** decimalsFor(currency));
  if (currency === env.baseCurrency) return minor;
  const cur = await db.currency.findUnique({ where: { code: currency } });
  if (!cur?.rate) return null;
  // cur.rate = units of currency per 1 base → base = amount / rate
  return convertMinor(minor, 1 / Number(cur.rate), decimalsFor(currency), decimalsFor(env.baseCurrency));
}

async function dhlRates(input: { country: string; postalCode?: string; city?: string; packages: Package[] }): Promise<CarrierRate[]> {
  if (!carrierStatus().dhl) return [];
  const base = env.dhl.test ? "https://express.api.dhl.com/mydhlapi/test" : "https://express.api.dhl.com/mydhlapi";
  const ship = new Date(Date.now() + 864e5);
  const body = {
    customerDetails: {
      shipperDetails: { postalCode: env.originPostalCode ?? "", cityName: env.originCity, countryCode: "MA" },
      receiverDetails: { postalCode: input.postalCode ?? "", cityName: input.city ?? "", countryCode: input.country },
    },
    accounts: [{ typeCode: "shipper", number: env.dhl.accountNumber }],
    plannedShippingDateAndTime: ship.toISOString().replace(/\.\d{3}Z$/, " GMT+00:00"),
    unitOfMeasurement: "metric",
    isCustomsDeclarable: input.country !== "MA",
    packages: input.packages.map((p) => ({
      weight: Math.max(0.1, Math.round(p.weightKg * 10) / 10),
      dimensions: { length: Math.ceil(p.lengthCm ?? 1), width: Math.ceil(p.widthCm ?? 1), height: Math.ceil(p.heightCm ?? 1) },
    })),
  };
  const res = await fetch(`${base}/rates`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Basic ${Buffer.from(`${env.dhl.apiKey}:${env.dhl.apiSecret}`).toString("base64")}` },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`DHL HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const json = (await res.json()) as { products?: { productCode: string; productName: string; totalPrice?: { currencyType: string; price: number; priceCurrency: string }[]; deliveryCapabilities?: { totalTransitDays?: number } }[] };
  const out: CarrierRate[] = [];
  for (const p of json.products ?? []) {
    const price = p.totalPrice?.find((t) => t.currencyType === "BILLC") ?? p.totalPrice?.[0];
    if (!price) continue;
    const priceBase = await toBase(price.price, price.priceCurrency);
    if (priceBase === null) continue;
    out.push({ serviceCode: p.productCode, name: `DHL ${p.productName}`, priceBase, days: p.deliveryCapabilities?.totalTransitDays ?? null });
  }
  return out;
}
