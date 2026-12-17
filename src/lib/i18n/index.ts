import { cache } from "react";
import en, { type Dictionary } from "./dictionaries/en";
import fr from "./dictionaries/fr";
import ar from "./dictionaries/ar";
import { db } from "@/lib/db";
import type { Locale } from "./config";

const base: Record<Locale, Dictionary> = { en, fr, ar };

function setPath(obj: Record<string, unknown>, path: string, value: string) {
  const parts = path.split(".");
  let cur: Record<string, unknown> = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const next = cur[parts[i]];
    if (typeof next !== "object" || next === null) return; // unknown key: ignore
    cur = next as Record<string, unknown>;
  }
  if (typeof cur[parts.at(-1)!] === "string") cur[parts.at(-1)!] = value;
}

/** Dictionary for a locale, with admin overrides from the `Translation` table applied. */
export const getDictionary = cache(async (locale: Locale): Promise<Dictionary> => {
  const dict = structuredClone(base[locale]);
  try {
    const overrides = await db.translation.findMany({ where: { locale } });
    for (const o of overrides) setPath(dict as unknown as Record<string, unknown>, o.key, o.value);
  } catch {
    // Database unavailable: fall back to bundled strings.
  }
  return dict;
});

export function baseDictionary(locale: Locale): Dictionary {
  return base[locale];
}

/** Flatten dictionary into dotted keys (used by the admin Languages screen). */
export function flattenDictionary(d: unknown, prefix = ""): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(d as Record<string, unknown>)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === "string") out[key] = v;
    else if (v && typeof v === "object") Object.assign(out, flattenDictionary(v, key));
  }
  return out;
}

export type { Dictionary };
