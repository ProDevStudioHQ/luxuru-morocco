import Link from "next/link";
import Image from "next/image";
import { Icon } from "@/components/ui/Icon";
import { Suspense } from "react";
import { getDictionary } from "@/lib/i18n";
import { fmt, lp, type Locale } from "@/lib/i18n/config";
import { getCategoryTree, getFacets, listProducts, type CatalogQuery, type CategoryNode } from "@/lib/services/catalog";
import { Breadcrumbs } from "./Breadcrumbs";
import { Filters, SortSelect } from "./Filters";
import { ProductGrid } from "./ProductCard";
import { CollectionViewTracker } from "./ViewTracker";
import { categoryIcon } from "@/lib/category-icons";

type Props = {
  locale: Locale; query: CatalogQuery; title: string; description?: string; imageUrl?: string | null;
  crumbs: { name: string; href: string }[]; basePath: string; root?: CategoryNode | null; activeSlug?: string; showType?: boolean;
  searchParams: Record<string, string | string[] | undefined>;
};

export async function Listing({ locale, query, title, description, imageUrl, crumbs, basePath, root, activeSlug, showType = false, searchParams }: Props) {
  const d = await getDictionary(locale);
  const [result, facets] = await Promise.all([
    listProducts(query, locale),
    getFacets({ categorySlug: query.categorySlug, collectionSlug: query.collectionSlug, type: query.type }, locale),
  ]);
  // Category filter: inside a category → its subcategories; on the shop-wide pages → every top-level category.
  const categories = root
    ? [root, ...root.children].map((c) => ({ slug: c.slug, name: c === root ? d.nav.viewAll : c.name, href: lp(locale, `/shop/${c.slug}`), active: c.slug === activeSlug }))
    : query.collectionSlug ? [] : (await getCategoryTree(locale)).map((c) => ({ slug: c.slug, name: c.name, href: lp(locale, `/shop/${c.slug}`), active: false }));
  // Any filter (not just sort/page) in the URL means "no match", otherwise the category is simply still empty.
  const filtered = Object.keys(searchParams).some((k) => k !== "sort" && k !== "page");
  const pageHref = (page: number) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(searchParams)) if (typeof v === "string" && k !== "page") p.set(k, v);
    if (page > 1) p.set("page", String(page));
    return `${lp(locale, basePath)}${p.size ? `?${p}` : ""}`;
  };

  return (
    <>
      <CollectionViewTracker slug={activeSlug ?? basePath} />
      <header className="container-lm pt-4 sm:pt-6">
        <Breadcrumbs items={crumbs} />
        <div className="bg-night-glow relative isolate mt-4 overflow-hidden rounded-[28px] text-white">
          <div className="aurora -z-10 opacity-70" aria-hidden />
          <div className="bg-dots absolute inset-0 -z-10" aria-hidden />
          {imageUrl && (
            <>
              <Image src={imageUrl} alt="" fill priority sizes="(min-width:1400px) 1400px, 100vw" className="-z-10 object-cover opacity-70" />
              <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(21,17,13,.92)_0%,rgba(21,17,13,.55)_55%,rgba(21,17,13,.15)_100%)] rtl:bg-[linear-gradient(270deg,rgba(21,17,13,.92)_0%,rgba(21,17,13,.55)_55%,rgba(21,17,13,.15)_100%)]" aria-hidden />
            </>
          )}
          <div className={`px-6 sm:px-10 ${imageUrl ? "py-12 sm:py-16" : "py-10 sm:py-12"}`}>
            <p className="glass inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold text-glow"><Icon name="sparkle" size={13} />{result.total === 1 ? d.catalog.resultsOne : fmt(d.catalog.results, { count: result.total })}</p>
            <h1 className="h1 mt-4 text-balance">{title}</h1>
            {description && <p className="mt-3 max-w-2xl text-base leading-relaxed text-white/80 sm:text-[1.0625rem]">{description}</p>}
          </div>
        </div>
        {root && root.children.length > 0 && (
          <nav aria-label={d.catalog.category} className="mt-4">
            <ul className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
              {categories.map((c) => (
                <li key={c.slug} className="shrink-0">
                  <Link href={c.href} aria-current={c.active ? "page" : undefined}
                    className={`inline-flex h-10 items-center rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors ${c.active ? "border-ink bg-ink text-surface" : "border-line-strong bg-surface hover:border-ink"}`}>
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </header>

      <div className="container-lm grid gap-8 pt-8 pb-24 lg:grid-cols-[250px_1fr] lg:gap-12">
        <aside aria-label={d.catalog.filters}>
          <Suspense><Filters facets={facets} categories={categories} showType={showType} total={result.total} /></Suspense>
        </aside>
        <section aria-label={title}>
          <div className="mb-6 flex items-center justify-between gap-4">
            <p className="text-sm text-muted" aria-live="polite">{(result.total === 1 ? d.catalog.resultsOne : fmt(d.catalog.results, { count: result.total }))}</p>
            <Suspense><SortSelect /></Suspense>
          </div>
          {result.items.length ? (
            <ProductGrid products={result.items} priorityCount={imageUrl ? 0 : 3} cols="lg:grid-cols-3" />
          ) : (
            filtered ? (
              <div className="py-24 text-center">
                <p className="text-xl font-semibold">{d.catalog.noResults}</p>
                <Link href={lp(locale, basePath)} className="btn-outline mt-6">{d.catalog.clearAll}</Link>
              </div>
            ) : (
              // A category with no products yet: honest "coming soon", never placeholder products.
              <div className="rounded-[28px] border border-dashed border-line-strong bg-surface px-6 py-16 text-center sm:py-20">
                <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-tint text-primary-ink"><Icon name={categoryIcon(root?.slug ?? "")} size={28} /></span>
                <h2 className="mt-6 font-serif text-3xl">{d.catalog.comingSoonTitle}</h2>
                <p className="mx-auto mt-3 max-w-md leading-relaxed text-muted">{fmt(d.catalog.comingSoonBody, { name: title })}</p>
                <div className="mt-8 flex flex-wrap justify-center gap-3">
                  <Link href={lp(locale, "/contact")} className="btn-primary"><Icon name="mail" size={16} />{d.catalog.comingSoonAsk}</Link>
                  <Link href={lp(locale, "/shop")} className="btn-outline">{d.nav.shopAll}</Link>
                </div>
              </div>
            )
          )}
          {result.pages > 1 && (
            <nav aria-label="Pagination" className="mt-16 flex items-center justify-center gap-6 text-sm">
              {result.page > 1 ? <Link href={pageHref(result.page - 1)} rel="prev" className="btn-outline btn-sm">{d.catalog.prev}</Link> : <span />}
              <span className="text-muted">{fmt(d.catalog.page, { page: result.page, total: result.pages })}</span>
              {result.page < result.pages ? <Link href={pageHref(result.page + 1)} rel="next" className="btn-outline btn-sm">{d.catalog.loadMore}</Link> : <span />}
            </nav>
          )}
        </section>
      </div>
    </>
  );
}
