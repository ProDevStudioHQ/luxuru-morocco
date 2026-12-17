import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { isLocale, lp, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { findCategory } from "@/lib/services/catalog";
import { getDisplayCurrency } from "@/lib/services/currency";
import { parseCatalogParams, type SearchParams } from "@/lib/services/catalog-params";
import { alternates } from "@/lib/seo";
import { Listing } from "@/components/catalog/Listing";

/** Old (hidden) Moroccan category URLs → closest room category, so existing links and search results keep working. */
const LEGACY: Record<string, string> = {
  "moroccan-tables": "living-room", "zellige-tables": "living-room-coffee-tables", "mosaic-tables": "living-room-coffee-tables",
  "round-tables": "side-tables", "coffee-tables": "living-room-coffee-tables", "dining-tables": "dining-room-dining-tables",
  "brass-tables": "side-tables", "wooden-tables": "living-room", "custom-tables": "living-room",
  "moroccan-art": "home-decoration", "traditional-moroccan-paintings": "wall-art", "contemporary-moroccan-art": "wall-art",
  "abstract-artwork": "wall-art", "canvas-paintings": "wall-art", "handmade-wall-art": "wall-art", "exclusive-art-collections": "wall-art",
};

type P = { params: Promise<{ locale: string; slug: string }>; searchParams: Promise<SearchParams> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const c = await findCategory(slug, locale);
  if (!c) return {};
  return {
    title: c.node.seoTitle || c.node.name,
    description: c.node.seoDescription || c.node.description,
    alternates: alternates(locale, `/shop/${slug}`),
    openGraph: c.node.imageUrl ? { images: [{ url: c.node.imageUrl }] } : undefined,
  };
}

export default async function CategoryPage({ params, searchParams }: P) {
  const { locale: raw, slug } = await params;
  if (!isLocale(raw)) notFound();
  const locale = raw as Locale;
  const [found, d, cur, sp] = await Promise.all([findCategory(slug, locale), getDictionary(locale), getDisplayCurrency(), searchParams]);
  if (!found) {
    // Only redirect while the old category is hidden; if an admin re-publishes it, findCategory finds it first.
    if (LEGACY[slug]) permanentRedirect(lp(locale, `/shop/${LEGACY[slug]}`));
    notFound();
  }
  const { node, parent } = found;
  const root = parent ?? node;
  const crumbs = [{ name: d.catalog.breadcrumbHome, href: lp(locale) }, { name: d.nav.shopAll, href: lp(locale, "/shop") }];
  if (parent) crumbs.push({ name: parent.name, href: lp(locale, `/shop/${parent.slug}`) });
  crumbs.push({ name: node.name, href: lp(locale, `/shop/${node.slug}`) });
  return (
    <Listing locale={locale} searchParams={sp} query={{ ...parseCatalogParams(sp, cur), categorySlug: node.slug }} title={node.name} description={node.description}
      imageUrl={parent ? null : node.imageUrl} crumbs={crumbs} basePath={`/shop/${node.slug}`} root={root} activeSlug={node.slug} />
  );
}
