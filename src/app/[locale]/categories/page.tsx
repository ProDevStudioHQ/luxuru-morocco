import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, lp, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { getSetting } from "@/lib/services/settings";
import { categoryProductCounts, getCategoryTree } from "@/lib/services/catalog";
import { alternates, JsonLd } from "@/lib/seo";
import { env } from "@/lib/env";
import { Breadcrumbs } from "@/components/catalog/Breadcrumbs";
import { CategoryBento } from "@/components/catalog/CategoryBento";

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const [d, brand] = await Promise.all([getDictionary(locale), getSetting("brand")]);
  return { title: { absolute: `${d.catalog.allCategories} | ${brand.name}` }, description: d.catalog.allCategoriesBody, alternates: alternates(locale, "/categories") };
}

/** All categories, with every subcategory listed under its card. Category and subcategory pages live under /shop/[slug]. */
export default async function CategoriesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale = raw as Locale;
  const [d, tree, counts] = await Promise.all([getDictionary(locale), getCategoryTree(locale), categoryProductCounts()]);
  const crumbs = [{ name: d.catalog.breadcrumbHome, href: lp(locale) }, { name: d.catalog.allCategories, href: lp(locale, "/categories") }];
  const itemList = {
    "@context": "https://schema.org", "@type": "CollectionPage", name: d.catalog.allCategories,
    mainEntity: { "@type": "ItemList", itemListElement: tree.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, url: `${env.siteUrl}${lp(locale, `/shop/${c.slug}`)}` })) },
  };
  return (
    <div className="container-lm pb-20 pt-4 sm:pt-6">
      <JsonLd data={itemList} />
      <Breadcrumbs items={crumbs} />
      <header className="mb-10 mt-8 max-w-3xl">
        <p className="eyebrow">{d.nav.shopByCategory}</p>
        <h1 className="h1 mt-3 text-balance">{d.catalog.allCategories}</h1>
        <p className="mt-4 text-[1.0625rem] leading-relaxed text-muted">{d.catalog.allCategoriesBody}</p>
      </header>
      <CategoryBento categories={tree} counts={counts} locale={locale} d={d} headingLevel="h2" />
      <section className="mt-16 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4" aria-label={d.catalog.category}>
        {tree.map((c) => (
          <div key={c.slug}>
            <h2 className="font-serif text-xl"><Link href={lp(locale, `/shop/${c.slug}`)} className="hover:text-primary-ink">{c.name}</Link></h2>
            <ul className="mt-3 space-y-1.5 border-s border-line ps-3 text-[0.9375rem]">
              {c.children.map((x) => (
                <li key={x.slug} className="flex justify-between gap-3">
                  <Link href={lp(locale, `/shop/${x.slug}`)} className="text-muted hover:text-ink">{x.name}</Link>
                  {counts[x.slug] ? <span className="font-mono text-xs text-muted">{counts[x.slug]}</span> : null}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </div>
  );
}
