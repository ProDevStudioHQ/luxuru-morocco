import { cache } from "react";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { convertMinor, decimalsFor } from "@/lib/money";

export const CURRENCY_COOKIE = "lm_currency";

export type CurrencyInfo = { code: string; name: string; decimals: number; rate: number | null; rateUpdatedAt: Date | null; rateSource: string | null };

export const listCurrencies = cache(async (): Promise<CurrencyInfo[]> => {
  const base: CurrencyInfo = { code: env.baseCurrency, name: env.baseCurrency, decimals: decimalsFor(env.baseCurrency), rate: 1, rateUpdatedAt: null, rateSource: "base" };
  try {
    const rows = await db.currency.findMany({ where: { enabled: true }, orderBy: [{ sortOrder: "asc" }, { code: "asc" }] });
    const list = rows.map((r) => ({
      code: r.code, name: r.name, decimals: r.decimals,
      rate: r.code === env.baseCurrency ? 1 : r.rate ? Number(r.rate) : null,
      rateUpdatedAt: r.rateUpdatedAt, rateSource: r.rateSource,
    }));
    if (!list.some((c) => c.code === env.baseCurrency)) list.unshift(base);
    // A currency without a known rate cannot be displayed.
    return list.filter((c) => c.rate !== null);
  } catch {
    return [base];
  }
});

export async function getCurrency(code: string): Promise<CurrencyInfo | undefined> {
  return (await listCurrencies()).find((c) => c.code === code);
}

/** The visitor's chosen DISPLAY currency (independent of language). */
export const getDisplayCurrency = cache(async (): Promise<CurrencyInfo> => {
  const jar = await cookies();
  const chosen = jar.get(CURRENCY_COOKIE)?.value?.toUpperCase();
  const all = await listCurrencies();
  return all.find((c) => c.code === chosen) ?? all.find((c) => c.code === env.baseCurrency) ?? all[0];
});

export function fromBase(amountBaseMinor: number, to: CurrencyInfo): number {
  if (to.code === env.baseCurrency || to.rate === null) return amountBaseMinor;
  return convertMinor(amountBaseMinor, to.rate, decimalsFor(env.baseCurrency), to.decimals);
}

// ───────────── Rate refresh (cron / admin button) ─────────────

type RateTable = { base: string; rates: Record<string, number>; source: string; at: Date };

async function fetchOpenExchangeRates(): Promise<RateTable> {
  if (!env.currencyApiKey) throw new Error("CURRENCY_API_KEY is not configured");
  const res = await fetch(`https://openexchangerates.org/api/latest.json?app_id=${encodeURIComponent(env.currencyApiKey)}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`openexchangerates HTTP ${res.status}`);
  const j = (await res.json()) as { base: string; rates: Record<string, number>; timestamp: number };
  return { base: j.base, rates: j.rates, source: "openexchangerates.org", at: new Date(j.timestamp * 1000) };
}

/** European Central Bank reference rates (free, EUR based; does not include every currency, e.g. MAD). */
async function fetchEcb(): Promise<RateTable> {
  const res = await fetch("https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml", { cache: "no-store" });
  if (!res.ok) throw new Error(`ECB HTTP ${res.status}`);
  const xml = await res.text();
  const rates: Record<string, number> = { EUR: 1 };
  for (const m of xml.matchAll(/currency='([A-Z]{3})' rate='([\d.]+)'/g)) rates[m[1]] = parseFloat(m[2]);
  const date = xml.match(/time='(\d{4}-\d{2}-\d{2})'/)?.[1];
  return { base: "EUR", rates, source: "ECB reference rates", at: date ? new Date(`${date}T16:00:00Z`) : new Date() };
}

export async function refreshExchangeRates(): Promise<{ updated: string[]; missing: string[]; source: string }> {
  const table = env.currencyProvider === "ecb" ? await fetchEcb() : await fetchOpenExchangeRates();
  const baseInTable = table.rates[env.baseCurrency];
  if (!baseInTable) throw new Error(`Base currency ${env.baseCurrency} not provided by ${table.source}`);
  const currencies = await db.currency.findMany();
  const updated: string[] = [], missing: string[] = [];
  for (const c of currencies) {
    if (c.code === env.baseCurrency) {
      await db.currency.update({ where: { code: c.code }, data: { rate: 1, rateSource: "base", rateUpdatedAt: table.at } });
      continue;
    }
    const r = table.rates[c.code];
    if (!r) { missing.push(c.code); continue; }
    // units of c per 1 base = (c per tableBase) / (base per tableBase)
    await db.currency.update({ where: { code: c.code }, data: { rate: r / baseInTable, rateSource: table.source, rateUpdatedAt: table.at } });
    updated.push(c.code);
  }
  return { updated, missing, source: table.source };
}
