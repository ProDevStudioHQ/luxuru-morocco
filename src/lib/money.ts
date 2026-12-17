/** Currency helpers. All amounts are integer minor units. Pure functions (unit-tested). */

export const CURRENCY_DECIMALS: Record<string, number> = { JPY: 0, KRW: 0, KWD: 3, BHD: 3, OMR: 3, JOD: 3, TND: 3 };
export const decimalsFor = (code: string, override?: number) => override ?? CURRENCY_DECIMALS[code] ?? 2;

export function formatMoney(minor: number, currency: string, locale = "en-GB", decimals?: number): string {
  const d = decimalsFor(currency, decimals);
  const value = minor / 10 ** d;
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency, minimumFractionDigits: d, maximumFractionDigits: d }).format(value);
  } catch {
    return `${value.toFixed(d)} ${currency}`;
  }
}

/**
 * Convert minor units between currencies.
 * `rate` = units of target per 1 unit of source (major units).
 */
export function convertMinor(amountMinor: number, rate: number, fromDecimals: number, toDecimals: number): number {
  const major = amountMinor / 10 ** fromDecimals;
  return Math.round(major * rate * 10 ** toDecimals);
}

/** Parse a user-entered major-unit string ("1 250,50" / "1250.5") into minor units. */
export function parseMajor(input: string, decimals = 2): number | null {
  const cleaned = input.replace(/\s/g, "").replace(/,(\d{1,2})$/, ".$1").replace(/,/g, "");
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  return Math.round(parseFloat(cleaned) * 10 ** decimals);
}

export const toMajorString = (minor: number, decimals = 2) => (minor / 10 ** decimals).toFixed(decimals);

/** ISO 4217 numeric codes needed by some gateways (CMI). */
export const ISO_NUMERIC: Record<string, string> = { MAD: "504", EUR: "978", USD: "840", GBP: "826", CAD: "124", AED: "784", SAR: "682", CHF: "756", JPY: "392", AUD: "036" };
