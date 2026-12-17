import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, lp, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { getCollection } from "@/lib/services/catalog";
import { getDisplayCurrency } from "@/lib/services/currency";
import { parseCatalogParams, type SearchParams } from "@/lib/services/catalog-params";
import { alternates } from "@/lib/seo";
import { Listing } from "@/components/catalog/Listing";

type P = { params: Promise<{ locale: string; slug: string }>; searchParams: Promise<SearchParams> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const c = await getCollection(slug, locale);
  return c ? { title: c.seoTitle || c.name, description: c.seoDescription || c.description, alternates: alternates(locale, `/collection/${slug}`) } : {};
}

export default async function CollectionPage({ params, searchParams }: P) {
  const { locale: raw, slug } = await params;
  if (!isLocale(raw)) notFound();
  const locale = raw as Locale;
  const [c, d, cur, sp] = await Promise.all([getCollection(slug, locale), getDictionary(locale), getDisplayCurrency(), searchParams]);
  if (!c) notFound();
  return (
    <Listing locale={locale} searchParams={sp} query={{ ...parseCatalogParams(sp, cur), collectionSlug: c.slug }} title={c.name} description={c.description} imageUrl={c.imageUrl}
      crumbs={[{ name: d.catalog.breadcrumbHome, href: lp(locale) }, { name: d.nav.shopAll, href: lp(locale, "/shop") }, { name: c.name, href: lp(locale, `/collection/${c.slug}`) }]}
      basePath={`/collection/${c.slug}`} activeSlug={c.slug} showType />
  );
}
