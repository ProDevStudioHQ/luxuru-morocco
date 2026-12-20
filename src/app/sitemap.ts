import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { locales } from "@/lib/i18n/config";

// Not at build time: the database is not reachable there, and the new version would start with an almost empty sitemap.
export const dynamic = "force-dynamic";

function entry(path: string, lastModified?: Date, priority = 0.5): MetadataRoute.Sitemap[number] {
  const p = path === "/" ? "" : path;
  return {
    url: `${env.siteUrl}/en${p}`, lastModified, priority,
    alternates: { languages: Object.fromEntries(locales.map((l) => [l, `${env.siteUrl}/${l}${p}`])) },
  };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const statics = ["/", "/shop", "/categories", "/trade", "/about", "/contact", "/journal"].map((p) => entry(p, undefined, p === "/" ? 1 : 0.7));
  try {
    const [products, categories, collections, pages] = await Promise.all([
      // Demo products are noindexed, so they are not listed.
      db.product.findMany({ where: { status: "PUBLISHED", isDemo: false }, select: { slug: true, updatedAt: true } }),
      db.category.findMany({ where: { isPublished: true, OR: [{ parentId: null }, { parent: { isPublished: true } }] }, select: { slug: true, updatedAt: true } }),
      db.collection.findMany({ where: { isPublished: true }, select: { slug: true, updatedAt: true } }),
      db.contentPage.findMany({ where: { isPublished: true, locale: "en", slug: { not: "about" } }, select: { slug: true, updatedAt: true } }),
    ]);
    return [
      ...statics,
      ...categories.map((c) => entry(`/shop/${c.slug}`, c.updatedAt, 0.8)),
      ...collections.map((c) => entry(`/collection/${c.slug}`, c.updatedAt, 0.7)),
      ...products.map((p) => entry(`/product/${p.slug}`, p.updatedAt, 0.9)),
      ...pages.map((p) => entry(p.slug.startsWith("journal/") ? `/${p.slug}` : `/pages/${p.slug}`, p.updatedAt, 0.4)),
    ];
  } catch {
    return statics;
  }
}
