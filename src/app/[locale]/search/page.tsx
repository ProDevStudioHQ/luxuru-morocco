import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { fmt, isLocale, lp, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { listProducts } from "@/lib/services/catalog";
import { ProductGrid } from "@/components/catalog/ProductCard";
import { SearchTracker } from "@/components/catalog/ViewTracker";

type P = { params: Promise<{ locale: string }>; searchParams: Promise<{ q?: string; page?: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return { title: (await getDictionary(locale)).catalog.searchTitle, robots: { index: false, follow: true } };
}

export default async function SearchPage({ params, searchParams }: P) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale = raw as Locale;
  const { q = "" } = await searchParams;
  const d = await getDictionary(locale);
  const term = q.trim().slice(0, 80);
  const result = term.length >= 2 ? await listProducts({ q: term, pageSize: 48 }, locale) : null;
  return (
    <div className="container-lm py-14 sm:py-20">
      <form action={lp(locale, "/search")} role="search" className="mx-auto max-w-2xl">
        <label htmlFor="q" className="eyebrow">{d.catalog.searchTitle}</label>
        <input id="q" name="q" type="search" defaultValue={term} minLength={2} maxLength={80} placeholder={d.catalog.searchPlaceholder} className="mt-3 w-full border-b border-charcoal bg-transparent py-3 font-serif text-3xl focus:outline-none sm:text-4xl" />
      </form>
      {result && (
        <section className="mt-16" aria-live="polite">
          <SearchTracker q={term} results={result.total} />
          <h1 className="h3 mb-10">{fmt(d.catalog.searchResults, { q: term })} <span className="text-base text-muted">({result.total})</span></h1>
          {result.items.length ? <ProductGrid products={result.items} /> : <p className="text-muted">{d.catalog.searchEmpty}</p>}
        </section>
      )}
    </div>
  );
}
