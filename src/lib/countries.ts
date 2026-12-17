/** ISO 3166-1 alpha-2 codes. Display names come from Intl.DisplayNames (localized). */
export const COUNTRY_CODES = (
  "AD AE AF AG AI AL AM AO AR AT AU AW AZ BA BB BD BE BF BG BH BI BJ BM BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CK CL CM CN CO CR CV CY CZ " +
  "DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FM FO FR GA GB GD GE GF GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IN IQ IS IT " +
  "JM JO JP KE KG KH KI KM KN KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MO MQ MR MS MT MU MV MW MX MY MZ NA NC NE NG NI NL NO NP NR NZ " +
  "OM PA PE PF PG PH PK PL PM PR PS PT PW PY QA RE RO RS RW SA SB SC SE SG SI SK SL SM SN SO SR SS ST SV SZ TC TD TG TH TJ TL TM TN TO TR TT TV TW TZ " +
  "UA UG US UY UZ VA VC VE VG VI VN VU WS XK YE YT ZA ZM ZW"
).split(" ");

export function countryName(code: string, locale = "en"): string {
  try {
    return new Intl.DisplayNames([locale], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

export type CountryOption = { code: string; name: string };

export function countryOptions(locale = "en"): CountryOption[] {
  return COUNTRY_CODES.map((code) => ({ code, name: countryName(code, locale) })).sort((a, b) => a.name.localeCompare(b.name, locale));
}

export const isCountry = (c: string) => COUNTRY_CODES.includes(c);

/**
 * Country-specific address rules. Countries not listed: postal code optional, no region.
 * pattern = postal code format check (address validation).
 */
type AddressRule = { postalRequired: boolean; regionRequired?: boolean; postalPattern?: RegExp; postalLabel?: string; regionLabel?: string };
const RULES: Record<string, AddressRule> = {
  US: { postalRequired: true, regionRequired: true, postalPattern: /^\d{5}(-\d{4})?$/, postalLabel: "ZIP code", regionLabel: "State" },
  CA: { postalRequired: true, regionRequired: true, postalPattern: /^[A-Za-z]\d[A-Za-z][ -]?\d[A-Za-z]\d$/, regionLabel: "Province" },
  GB: { postalRequired: true, postalPattern: /^[A-Za-z]{1,2}\d[A-Za-z\d]?\s*\d[A-Za-z]{2}$/, postalLabel: "Postcode" },
  FR: { postalRequired: true, postalPattern: /^\d{5}$/ },
  DE: { postalRequired: true, postalPattern: /^\d{5}$/ },
  ES: { postalRequired: true, postalPattern: /^\d{5}$/, regionRequired: false },
  IT: { postalRequired: true, postalPattern: /^\d{5}$/ },
  NL: { postalRequired: true, postalPattern: /^\d{4}\s?[A-Za-z]{2}$/ },
  BE: { postalRequired: true, postalPattern: /^\d{4}$/ },
  CH: { postalRequired: true, postalPattern: /^\d{4}$/ },
  MA: { postalRequired: false, postalPattern: /^\d{5}$/ },
  AU: { postalRequired: true, regionRequired: true, postalPattern: /^\d{4}$/, regionLabel: "State / territory" },
  JP: { postalRequired: true, regionRequired: true, postalPattern: /^\d{3}-?\d{4}$/, regionLabel: "Prefecture" },
  CN: { postalRequired: true, regionRequired: true, postalPattern: /^\d{6}$/, regionLabel: "Province" },
  IN: { postalRequired: true, regionRequired: true, postalPattern: /^\d{6}$/, postalLabel: "PIN code", regionLabel: "State" },
  BR: { postalRequired: true, regionRequired: true, postalPattern: /^\d{5}-?\d{3}$/, regionLabel: "State" },
  MX: { postalRequired: true, regionRequired: true, postalPattern: /^\d{5}$/, regionLabel: "State" },
  AE: { postalRequired: false, regionRequired: true, regionLabel: "Emirate" },
  SA: { postalRequired: true, postalPattern: /^\d{5}(-\d{4})?$/ },
};
export const addressRule = (country: string): AddressRule => RULES[country] ?? { postalRequired: false };

/** International phone check (E.164-ish, lenient on spaces/dashes). */
export function normalizePhone(input: string): string | null {
  const s = input.replace(/[\s().-]/g, "");
  const withPlus = s.startsWith("00") ? `+${s.slice(2)}` : s;
  return /^\+[1-9]\d{6,14}$/.test(withPlus) ? withPlus : null;
}
