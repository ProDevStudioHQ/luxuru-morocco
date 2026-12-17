import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, lp, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { getDisplayCurrency } from "@/lib/services/currency";
import { parseCatalogParams, type SearchParams } from "@/lib/services/catalog-params";
import { alternates } from "@/lib/seo";
import { Listing } from "@/components/catalog/Listing";

type P = { params: Promise<{ locale: string }>; searchParams: Promise<SearchParams> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const d = await getDictionary(locale);
  return { title: d.nav.shopAll, description: d.meta.defaultDescription, alternates: alternates(locale, "/shop") };
}

export default async function ShopPage({ params, searchParams }: P) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale = raw as Locale;
  const sp = await searchParams;
  const [d, cur] = await Promise.all([getDictionary(locale), getDisplayCurrency()]);
  return (
    <Listing locale={locale} searchParams={sp} query={parseCatalogParams(sp, cur)} title={d.nav.shopAll} description={d.meta.defaultDescription}
      crumbs={[{ name: d.catalog.breadcrumbHome, href: lp(locale) }, { name: d.nav.shopAll, href: lp(locale, "/shop") }]} basePath="/shop" />
  );
}
