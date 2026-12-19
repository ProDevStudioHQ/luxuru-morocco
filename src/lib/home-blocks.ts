/** Parts the owner adds to the home page in the dashboard. Pure functions: which ones show now, and the page order. */
export const BLOCK_TYPES = ["announcement", "banner", "listings", "offer", "photoText", "video", "photos", "text"] as const;
type L = { en: string; fr?: string; ar?: string };
export type HomeBlock = {
  /** "b-…", also used in sectionOrder and hiddenSections. */
  id: string;
  type: (typeof BLOCK_TYPES)[number];
  title: L; body: L; button: L;
  /** Site path or https address. */
  href: string;
  tone: "gold" | "dark" | "light";
  /** photoText: photo first ("start") or last ("end"). banner: text under the photo, or "over" it. */
  layout: "start" | "end" | "over";
  imageUrl: string; images: string[]; videoUrl: string;
  source: "chosen" | "category" | "new" | "best" | "sale";
  category: string; productSlugs: string[]; count: number;
  /** Optional dates (ISO). Outside them the part is not shown. An offer ends at `until`. */
  from: string; until: string;
  code: string;
};

const s = (v: unknown) => (typeof v === "string" ? v : "");
const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && !!x) : []);
const loc = (v: unknown): L => { const o = (v ?? {}) as Record<string, unknown>; return { en: s(o.en), fr: s(o.fr), ar: s(o.ar) }; };
const one = <T extends string>(v: unknown, all: readonly T[], d: T): T => (all.includes(v as T) ? (v as T) : d);
const image = (v: unknown) => (/^(\/(?!\/)|https:\/\/)/.test(s(v)) ? s(v) : "");
const time = (v: string) => { const t = v ? new Date(v).getTime() : NaN; return Number.isNaN(t) ? null : t; };

/** Parts to show at `now`, with every field made safe (the stored JSON is not trusted). */
export function activeBlocks(stored: unknown, now: number): HomeBlock[] {
  if (!Array.isArray(stored)) return [];
  return stored.flatMap((x: Record<string, unknown> | null) => {
    if (!x || !/^b-[\w-]+$/.test(s(x.id)) || !BLOCK_TYPES.includes(x.type as HomeBlock["type"])) return [];
    const from = time(s(x.from)), until = time(s(x.until));
    if ((from !== null && now < from) || (until !== null && now >= until)) return [];
    return [{
      id: s(x.id), type: x.type as HomeBlock["type"], title: loc(x.title), body: loc(x.body), button: loc(x.button), href: image(x.href),
      tone: one(x.tone, ["gold", "dark", "light"] as const, "gold"), layout: one(x.layout, ["start", "end", "over"] as const, "start"),
      imageUrl: image(x.imageUrl), images: list(x.images).filter((u) => image(u)), videoUrl: image(x.videoUrl),
      source: one(x.source, ["chosen", "category", "new", "best", "sale"] as const, "new"),
      category: s(x.category), productSlugs: list(x.productSlugs), count: x.count === 8 ? 8 : 4,
      from: s(x.from), until: until === null ? "" : s(x.until), code: s(x.code),
    }];
  });
}

/** Saved order first, then built-in parts and added parts it does not mention. The hero opens the page unless it was moved. */
export function pageOrder(saved: string[], builtIn: readonly string[], blocks: { id: string }[]): string[] {
  const all = new Set(["hero", ...builtIn, ...blocks.map((b) => b.id)]);
  const known = [...new Set(saved)].filter((k) => all.has(k));
  if (!known.includes("hero")) known.unshift("hero");
  return [...known, ...[...all].filter((k) => !known.includes(k))];
}
