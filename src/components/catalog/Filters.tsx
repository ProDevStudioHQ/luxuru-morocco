"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Icon } from "@/components/ui/Icon";
import { useShop } from "@/components/layout/ShopProvider";
import { fmt } from "@/lib/i18n/config";

type Facet = { value: string; count: number };
export type FiltersProps = {
  facets: { materials: Facet[]; colors: Facet[]; styles: Facet[] };
  categories: { slug: string; name: string; href: string; active: boolean }[];
  showType: boolean;
  total: number;
};

function useParamsNav() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const set = (mutate: (p: URLSearchParams) => void) => {
    const p = new URLSearchParams(sp.toString());
    mutate(p);
    p.delete("page");
    start(() => router.push(`${pathname}${p.size ? `?${p}` : ""}`, { scroll: false }));
  };
  return { sp, set, pending };
}

function Group({ title, children, defaultOpen = true }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  return (
    <details open={defaultOpen} className="group border-b border-tint-deep py-4 last:border-b-0">
      <summary className="flex list-none items-center justify-between text-sm font-semibold [&::-webkit-details-marker]:hidden">
        {title}<Icon name="chevronDown" size={14} className="transition-transform group-open:rotate-180" />
      </summary>
      <div className="mt-4">{children}</div>
    </details>
  );
}

function FilterBody({ facets, categories, showType }: Omit<FiltersProps, "total">) {
  const { dict, money } = useShop();
  const { sp, set } = useParamsNav();
  const list = (key: string) => (sp.get(key) ?? "").split(",").filter(Boolean);
  const toggle = (key: string, value: string) => set((p) => {
    const cur = new Set((p.get(key) ?? "").split(",").filter(Boolean));
    if (cur.has(value)) cur.delete(value); else cur.add(value);
    if (cur.size) p.set(key, [...cur].join(",")); else p.delete(key);
  });
  const radio = (key: string, value: string | null) => set((p) => (value && p.get(key) !== value ? p.set(key, value) : p.delete(key)));
  const [min, setMin] = useState(sp.get("min") ?? "");
  const [max, setMax] = useState(sp.get("max") ?? "");

  const checkboxes = (key: string, items: Facet[]) => (
    <ul className="space-y-2.5">
      {items.map((f) => (
        <li key={f.value}>
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" className="checkbox" checked={list(key).includes(f.value)} onChange={() => toggle(key, f.value)} />
            <span className="flex-1">{f.value}</span><span className="text-xs text-muted">{f.count}</span>
          </label>
        </li>
      ))}
    </ul>
  );

  return (
    <div>
      {categories.length > 0 && (
        <Group title={dict.catalog.category}>
          <ul className="space-y-2.5">
            {categories.map((c) => <li key={c.slug}><Link href={c.href} className={`-mx-2 flex items-center gap-2 rounded-xl px-2 py-1.5 text-sm transition-colors ${c.active ? "bg-primary font-semibold text-on-primary" : "hover:bg-surface hover:text-primary-ink"}`} aria-current={c.active ? "page" : undefined}><span className={`size-1.5 rounded-full ${c.active ? "bg-glow" : "bg-primary/30"}`} aria-hidden />{c.name}</Link></li>)}
          </ul>
        </Group>
      )}
      {showType && (
        <Group title={dict.catalog.productType}>
          <div className="flex flex-wrap gap-2">
            {(["TABLE", "ART"] as const).map((t) => (
              <button key={t} type="button" aria-pressed={sp.get("type") === t} onClick={() => radio("type", t)} className={`btn-sm btn ${sp.get("type") === t ? "border-primary bg-primary text-on-primary" : "border-tint-deep bg-surface hover:border-primary"}`}>{t === "TABLE" ? dict.catalog.typeTable : dict.catalog.typeArt}</button>
            ))}
          </div>
        </Group>
      )}
      <Group title={`${dict.catalog.price} (${money.code})`}>
        <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); set((p) => { if (min) p.set("min", min); else p.delete("min"); if (max) p.set("max", max); else p.delete("max"); }); }}>
          <label className="flex-1"><span className="label">{dict.catalog.min}</span><input inputMode="decimal" className="input min-h-10" value={min} onChange={(e) => setMin(e.target.value.replace(/[^\d.]/g, ""))} /></label>
          <label className="flex-1"><span className="label">{dict.catalog.max}</span><input inputMode="decimal" className="input min-h-10" value={max} onChange={(e) => setMax(e.target.value.replace(/[^\d.]/g, ""))} /></label>
          <button type="submit" className="btn-outline btn-sm min-h-10" aria-label={dict.catalog.apply}><Icon name="arrowRight" size={14} className="flip-rtl" /></button>
        </form>
      </Group>
      {facets.materials.length > 0 && <Group title={dict.catalog.material}>{checkboxes("material", facets.materials)}</Group>}
      {facets.colors.length > 0 && <Group title={dict.catalog.color}>{checkboxes("color", facets.colors)}</Group>}
      {facets.styles.length > 0 && <Group title={dict.catalog.style} defaultOpen={false}>{checkboxes("style", facets.styles)}</Group>}
      <Group title={dict.catalog.dimensions} defaultOpen={false}>
        <ul className="space-y-2.5">
          {([["small", dict.catalog.sizeSmall], ["medium", dict.catalog.sizeMedium], ["large", dict.catalog.sizeLarge]] as const).map(([v, l]) => (
            <li key={v}><label className="flex items-center gap-3 text-sm"><input type="radio" name="size" className="checkbox" checked={sp.get("size") === v} onChange={() => radio("size", v)} onClick={() => sp.get("size") === v && radio("size", null)} />{l}</label></li>
          ))}
        </ul>
      </Group>
      <Group title={dict.catalog.availability}>
        <ul className="space-y-2.5">
          {([["in_stock", dict.catalog.inStock], ["made_to_order", dict.catalog.madeToOrder]] as const).map(([v, l]) => (
            <li key={v}><label className="flex items-center gap-3 text-sm"><input type="radio" name="availability" className="checkbox" checked={sp.get("availability") === v} onChange={() => radio("availability", v)} onClick={() => sp.get("availability") === v && radio("availability", null)} />{l}</label></li>
          ))}
          <li><label className="flex items-center gap-3 text-sm"><input type="checkbox" className="checkbox" checked={sp.get("handmade") === "1"} onChange={() => radio("handmade", "1")} />{dict.catalog.handmadeOnly}</label></li>
        </ul>
      </Group>
    </div>
  );
}

export function Filters(props: FiltersProps) {
  const { dict } = useShop();
  const { sp, set, pending } = useParamsNav();
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (open) closeRef.current?.focus(); document.body.style.overflow = open ? "hidden" : ""; }, [open]);
  const active = ["type", "min", "max", "material", "color", "style", "size", "availability", "handmade"].filter((k) => sp.get(k)).length;
  const clear = () => set((p) => ["type", "min", "max", "material", "color", "style", "size", "availability", "handmade"].forEach((k) => p.delete(k)));
  return (
    <>
      <div className="sticky top-36 hidden max-h-[calc(100vh-10rem)] overflow-y-auto rounded-[24px] border border-tint-deep bg-tint px-5 pb-2 pt-5 lg:block" aria-busy={pending}>
        <div className="flex items-center justify-between border-b border-tint-deep pb-4">
          <p className="flex items-center gap-2 text-sm font-semibold"><span className="flex size-8 items-center justify-center rounded-xl bg-primary text-on-primary"><Icon name="filter" size={15} /></span>{dict.catalog.filters}</p>
          {active > 0 && <button type="button" onClick={clear} className="text-xs text-muted underline underline-offset-4 hover:text-accent">{dict.catalog.clearAll}</button>}
        </div>
        <FilterBody {...props} />
      </div>
      <button type="button" className="btn-outline btn-sm lg:hidden" onClick={() => setOpen(true)} aria-expanded={open}>
        <Icon name="filter" size={16} />{dict.catalog.filters}{active > 0 && ` (${active})`}
      </button>
      {open && (
        <div role="dialog" aria-modal="true" aria-label={dict.catalog.filters} className="fixed inset-0 z-[60] lg:hidden">
          <div className="absolute inset-0 bg-night/50 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 flex max-h-[88vh] flex-col rounded-t-[28px] bg-tint shadow-lift animate-rise">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <p className="text-xl font-semibold">{dict.catalog.filters}</p>
              <button ref={closeRef} type="button" className="btn-icon -me-2" aria-label={dict.nav.close} onClick={() => setOpen(false)}><Icon name="close" /></button>
            </div>
            <div className="flex-1 overflow-y-auto px-5"><FilterBody {...props} /></div>
            <div className="grid grid-cols-2 gap-3 border-t border-line p-4">
              <button type="button" className="btn-outline" onClick={clear}>{dict.catalog.clearAll}</button>
              <button type="button" className="btn-primary" onClick={() => setOpen(false)}>{pending ? dict.common.loading : `${dict.catalog.apply} · ${(props.total === 1 ? dict.catalog.resultsOne : fmt(dict.catalog.results, { count: props.total }))}`}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function SortSelect() {
  const { dict } = useShop();
  const { sp, set } = useParamsNav();
  const opts = [["featured", dict.catalog.sortFeatured], ["newest", dict.catalog.sortNewest], ["best", dict.catalog.sortBestSelling], ["price_asc", dict.catalog.sortPriceAsc], ["price_desc", dict.catalog.sortPriceDesc]] as const;
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="hidden text-muted sm:inline">{dict.catalog.sort}</span>
      <select className="input min-h-10 w-auto rounded-full border-tint-deep bg-tint py-1.5 ps-4 font-medium" value={sp.get("sort") ?? "featured"} onChange={(e) => set((p) => (e.target.value === "featured" ? p.delete("sort") : p.set("sort", e.target.value)))}>
        {opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}
