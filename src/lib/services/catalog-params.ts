import type { ProductType } from "@prisma/client";
import type { CatalogQuery, SortKey } from "./catalog";
import { env } from "@/lib/env";
import { decimalsFor } from "@/lib/money";
import type { CurrencyInfo } from "./currency";

export type SearchParams = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const many = (v: string | string[] | undefined) => (v === undefined ? [] : (Array.isArray(v) ? v : v.split(","))).map((s) => s.trim()).filter(Boolean).slice(0, 20);
const SORTS: SortKey[] = ["featured", "newest", "best", "price_asc", "price_desc"];

/** Parses URL filters. Price bounds are entered in the DISPLAY currency and converted to base for querying. */
export function parseCatalogParams(sp: SearchParams, display: CurrencyInfo): CatalogQuery {
  const toBase = (major: string | undefined) => {
    if (!major || !/^\d+(\.\d+)?$/.test(major)) return undefined;
    const rate = display.code === env.baseCurrency ? 1 : display.rate ?? 1;
    return Math.round((parseFloat(major) / rate) * 10 ** decimalsFor(env.baseCurrency));
  };
  const type = one(sp.type)?.toUpperCase();
  const sort = one(sp.sort) as SortKey | undefined;
  const size = one(sp.size);
  const avail = one(sp.availability);
  return {
    type: type === "TABLE" || type === "ART" || type === "OTHER" ? (type as ProductType) : undefined,
    collectionSlug: one(sp.collection)?.slice(0, 80),
    q: one(sp.q)?.slice(0, 80),
    minPrice: toBase(one(sp.min)), maxPrice: toBase(one(sp.max)),
    materials: many(sp.material), colors: many(sp.color), styles: many(sp.style),
    availability: avail === "in_stock" || avail === "made_to_order" ? avail : undefined,
    handmade: one(sp.handmade) === "1",
    size: size === "small" || size === "medium" || size === "large" ? size : undefined,
    sort: sort && SORTS.includes(sort) ? sort : "featured",
    page: Math.min(500, Math.max(1, parseInt(one(sp.page) ?? "1", 10) || 1)),
  };
}
