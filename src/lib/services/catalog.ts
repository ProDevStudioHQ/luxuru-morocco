import { cache } from "react";
import { Prisma, type ProductType } from "@prisma/client";
import { db } from "@/lib/db";
import type { Locale } from "@/lib/i18n/config";

export const PAGE_SIZE = 12;

type Translated = { locale: string };
export function pickT<T extends Translated>(rows: T[], locale: Locale): T | undefined {
  return rows.find((r) => r.locale === locale) ?? rows.find((r) => r.locale === "en") ?? rows[0];
}
const tWhere = (locale: Locale) => ({ where: { locale: { in: Array.from(new Set([locale, "en"])) } } });

// ───────────── DTOs ─────────────

export type Availability = "in_stock" | "low_stock" | "made_to_order" | "sold_out";
export type ProductCard = {
  id: string; slug: string; type: ProductType; name: string; shortDescription: string;
  price: number; compareAtPrice: number | null; hasPriceRange: boolean;
  image: { url: string; alt: string } | null; hoverImage: { url: string; alt: string } | null;
  availability: Availability; stock: number;
  isNew: boolean; isBestSeller: boolean; isExclusive: boolean; isLimitedEdition: boolean; editionSize: number | null; isHandmade: boolean; isQuoteOnly: boolean; isDemo: boolean;
  quickAddVariantId: string | null;
  /** Short material label and formatted dimensions, e.g. "W 82 × D 78 × H 74 cm" (null when not entered). */
  material: string; dims: string | null;
};

const cardInclude = (locale: Locale) =>
  ({
    translations: tWhere(locale),
    images: { orderBy: { sortOrder: "asc" as const }, take: 2 },
    variants: { where: { isActive: true }, orderBy: { sortOrder: "asc" as const } },
  }) satisfies Prisma.ProductInclude;

type CardRow = Prisma.ProductGetPayload<{ include: ReturnType<typeof cardInclude> }>;

const NEW_DAYS = 45;
const BEST_SELLER_MIN_SALES = 3;

export function availabilityOf(stock: number, allowBackorder: boolean, lowThreshold = 2): Availability {
  if (stock > 0) return stock <= lowThreshold ? "low_stock" : "in_stock";
  return allowBackorder ? "made_to_order" : "sold_out";
}

const cm = (d: Prisma.Decimal | null) => (d == null ? 0 : Math.round(Number(d) * 10) / 10);
/** Real dimensions from the product record — never estimated. */
export function formatDims(p: { widthCm: Prisma.Decimal | null; depthCm: Prisma.Decimal | null; heightCm: Prisma.Decimal | null; diameterCm: Prisma.Decimal | null }) {
  const [w, d, h, dia] = [cm(p.widthCm), cm(p.depthCm), cm(p.heightCm), cm(p.diameterCm)];
  const parts = dia ? [`Ø ${dia}`] : [w && `W ${w}`, d && `D ${d}`].filter(Boolean) as string[];
  if (h) parts.push(`H ${h}`);
  return parts.length ? `${parts.join(" × ")} cm` : null;
}

export function toCard(p: CardRow, locale: Locale): ProductCard {
  const t = pickT(p.translations, locale);
  const prices = p.variants.map((v) => v.price ?? p.basePrice);
  const stock = p.variants.reduce((s, v) => s + Math.max(0, v.stock), 0);
  const backorder = p.variants.some((v) => v.allowBackorder);
  const name = t?.name ?? p.slug;
  const img = (i?: { url: string; alt: string }) => (i ? { url: i.url, alt: i.alt || name } : null);
  return {
    id: p.id, slug: p.slug, type: p.type, name, shortDescription: t?.shortDescription ?? "",
    price: prices.length ? Math.min(...prices) : p.basePrice, compareAtPrice: p.compareAtPrice,
    hasPriceRange: new Set(prices).size > 1,
    image: img(p.images[0]), hoverImage: img(p.images[1]),
    availability: p.isQuoteOnly ? "made_to_order" : availabilityOf(stock, backorder), stock,
    isNew: !!p.publishedAt && Date.now() - p.publishedAt.getTime() < NEW_DAYS * 864e5,
    isBestSeller: p.salesCount >= BEST_SELLER_MIN_SALES,
    isExclusive: p.isExclusive, isLimitedEdition: p.isLimitedEdition && !!p.editionSize, editionSize: p.editionSize,
    isHandmade: p.isHandmade, isQuoteOnly: p.isQuoteOnly, isDemo: p.isDemo,
    quickAddVariantId: !p.isQuoteOnly && p.variants.length === 1 && (p.variants[0].stock > 0 || p.variants[0].allowBackorder) ? p.variants[0].id : null,
    material: p.material ?? "", dims: formatDims(p),
  };
}

// ───────────── Listing ─────────────

export type SortKey = "featured" | "newest" | "best" | "price_asc" | "price_desc";
export type CatalogQuery = {
  categorySlug?: string; collectionSlug?: string; type?: ProductType; q?: string;
  minPrice?: number; maxPrice?: number; // base minor units
  materials?: string[]; colors?: string[]; styles?: string[];
  availability?: "in_stock" | "made_to_order"; handmade?: boolean; size?: "small" | "medium" | "large";
  sort?: SortKey; page?: number; pageSize?: number;
};

async function categoryIds(slug: string): Promise<string[]> {
  const cat = await db.category.findUnique({ where: { slug }, include: { children: { select: { id: true } } } });
  return cat ? [cat.id, ...cat.children.map((c) => c.id)] : [];
}

export async function buildWhere(q: CatalogQuery, locale: Locale): Promise<Prisma.ProductWhereInput> {
  const and: Prisma.ProductWhereInput[] = [{ status: "PUBLISHED" }];
  if (q.categorySlug) and.push({ categoryId: { in: await categoryIds(q.categorySlug) } });
  if (q.collectionSlug) and.push({ collections: { some: { collection: { slug: q.collectionSlug, isPublished: true } } } });
  if (q.type) and.push({ type: q.type });
  if (q.minPrice != null) and.push({ basePrice: { gte: q.minPrice } });
  if (q.maxPrice != null) and.push({ basePrice: { lte: q.maxPrice } });
  if (q.materials?.length) and.push({ material: { in: q.materials } });
  if (q.colors?.length) and.push({ color: { in: q.colors } });
  if (q.styles?.length) and.push({ style: { in: q.styles } });
  if (q.handmade) and.push({ isHandmade: true });
  if (q.availability === "in_stock") and.push({ isQuoteOnly: false, variants: { some: { isActive: true, stock: { gt: 0 } } } });
  if (q.availability === "made_to_order") and.push({ OR: [{ isQuoteOnly: true }, { variants: { some: { isActive: true, stock: { lte: 0 }, allowBackorder: true } } }] });
  if (q.size) {
    const range = q.size === "small" ? { lt: 60 } : q.size === "medium" ? { gte: 60, lte: 120 } : { gt: 120 };
    and.push({ OR: [{ widthCm: range }, { diameterCm: range }] });
  }
  if (q.q) {
    const term = q.q.trim().slice(0, 80);
    and.push({
      OR: [
        { translations: { some: { locale: { in: [locale, "en"] }, OR: [{ name: { contains: term, mode: "insensitive" } }, { shortDescription: { contains: term, mode: "insensitive" } }, { description: { contains: term, mode: "insensitive" } }] } } },
        { material: { contains: term, mode: "insensitive" } },
        { style: { contains: term, mode: "insensitive" } },
        { variants: { some: { sku: { equals: term, mode: "insensitive" } } } },
        { category: { translations: { some: { name: { contains: term, mode: "insensitive" } } } } },
      ],
    });
  }
  return { AND: and };
}

function orderBy(sort: SortKey = "featured"): Prisma.ProductOrderByWithRelationInput[] {
  switch (sort) {
    case "newest": return [{ publishedAt: "desc" }, { createdAt: "desc" }];
    case "best": return [{ salesCount: "desc" }, { sortOrder: "asc" }];
    case "price_asc": return [{ basePrice: "asc" }];
    case "price_desc": return [{ basePrice: "desc" }];
    // The dashboard (Products → Place of listings) numbers sortOrder; products not placed yet (0) come first, featured ones leading.
    default: return [{ sortOrder: "asc" }, { isFeatured: "desc" }, { createdAt: "desc" }, { id: "asc" }];
  }
}

export async function listProducts(q: CatalogQuery, locale: Locale) {
  const where = await buildWhere(q, locale);
  const pageSize = q.pageSize ?? PAGE_SIZE;
  const page = Math.max(1, q.page ?? 1);
  const [rows, total] = await Promise.all([
    db.product.findMany({ where, include: cardInclude(locale), orderBy: orderBy(q.sort), skip: (page - 1) * pageSize, take: pageSize }),
    db.product.count({ where }),
  ]);
  return { items: rows.map((r) => toCard(r, locale)), total, page, pages: Math.max(1, Math.ceil(total / pageSize)) };
}

/** Facet values available within a scope (category/collection/type) — only values that exist. */
export async function getFacets(scope: Pick<CatalogQuery, "categorySlug" | "collectionSlug" | "type">, locale: Locale) {
  const where = await buildWhere(scope, locale);
  const [materials, colors, styles, price] = await Promise.all([
    db.product.groupBy({ by: ["material"], where: { AND: [where, { material: { not: null } }] }, _count: true }),
    db.product.groupBy({ by: ["color"], where: { AND: [where, { color: { not: null } }] }, _count: true }),
    db.product.groupBy({ by: ["style"], where: { AND: [where, { style: { not: null } }] }, _count: true }),
    db.product.aggregate({ where, _min: { basePrice: true }, _max: { basePrice: true } }),
  ]);
  return {
    materials: materials.map((m) => ({ value: m.material!, count: m._count })),
    colors: colors.map((m) => ({ value: m.color!, count: m._count })),
    styles: styles.map((m) => ({ value: m.style!, count: m._count })),
    minPrice: price._min.basePrice ?? 0, maxPrice: price._max.basePrice ?? 0,
  };
}

export async function productsBySlugs(slugs: string[], locale: Locale) {
  if (!slugs.length) return [];
  const rows = await db.product.findMany({ where: { slug: { in: slugs }, status: "PUBLISHED" }, include: cardInclude(locale) });
  return slugs.map((s) => rows.find((r) => r.slug === s)).filter(Boolean).map((r) => toCard(r!, locale));
}

export async function productsByIds(ids: string[], locale: Locale) {
  if (!ids.length) return [];
  const rows = await db.product.findMany({ where: { id: { in: ids }, status: "PUBLISHED" }, include: cardInclude(locale) });
  return ids.map((s) => rows.find((r) => r.id === s)).filter(Boolean).map((r) => toCard(r!, locale));
}

/** Products with a real old price above today's price. */
export async function productsOnSale(locale: Locale, take: number) {
  const rows = await db.product.findMany({ where: { status: "PUBLISHED", compareAtPrice: { gt: db.product.fields.basePrice } }, include: cardInclude(locale), orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }], take });
  return rows.map((r) => toCard(r, locale));
}

export async function homeShelves(locale: Locale) {
  const base = { status: "PUBLISHED" as const };
  const [best, newest, exclusive, limited] = await Promise.all([
    db.product.findMany({ where: { ...base, salesCount: { gte: BEST_SELLER_MIN_SALES } }, include: cardInclude(locale), orderBy: { salesCount: "desc" }, take: 8 }),
    db.product.findMany({ where: base, include: cardInclude(locale), orderBy: [{ publishedAt: "desc" }], take: 8 }),
    db.product.findMany({ where: { ...base, isExclusive: true }, include: cardInclude(locale), orderBy: { sortOrder: "asc" }, take: 8 }),
    db.product.findMany({ where: { ...base, isLimitedEdition: true, editionSize: { not: null } }, include: cardInclude(locale), orderBy: { sortOrder: "asc" }, take: 8 }),
  ]);
  const featured = await db.product.findMany({ where: { ...base, isFeatured: true }, include: cardInclude(locale), orderBy: { sortOrder: "asc" }, take: 8 });
  return {
    bestSellers: best.map((r) => toCard(r, locale)),
    // When there are not enough sales yet, "featured" is shown instead of fabricating best sellers.
    featured: featured.map((r) => toCard(r, locale)),
    newArrivals: newest.map((r) => toCard(r, locale)),
    exclusive: exclusive.map((r) => toCard(r, locale)),
    limited: limited.map((r) => toCard(r, locale)),
  };
}

// ───────────── Categories & collections ─────────────

export type CategoryNode = { id: string; slug: string; name: string; description: string; imageUrl: string | null; seoTitle?: string | null; seoDescription?: string | null; parentSlug: string | null; children: CategoryNode[] };

export const getCategoryTree = cache(async (locale: Locale): Promise<CategoryNode[]> => {
  try {
    const rows = await db.category.findMany({ where: { isPublished: true }, include: { translations: tWhere(locale), parent: { select: { slug: true } } }, orderBy: { sortOrder: "asc" } });
    const map = new Map<string, CategoryNode>();
    for (const r of rows) {
      const t = pickT(r.translations, locale);
      map.set(r.id, { id: r.id, slug: r.slug, name: t?.name ?? r.slug, description: t?.description ?? "", imageUrl: r.imageUrl, seoTitle: t?.seoTitle, seoDescription: t?.seoDescription, parentSlug: r.parent?.slug ?? null, children: [] });
    }
    const roots: CategoryNode[] = [];
    for (const r of rows) {
      const node = map.get(r.id)!;
      if (r.parentId && map.has(r.parentId)) map.get(r.parentId)!.children.push(node);
      // A subcategory whose main category is hidden is hidden with it (it must not become a main category).
      else if (!r.parentId) roots.push(node);
    }
    return roots;
  } catch {
    return [];
  }
});

export async function findCategory(slug: string, locale: Locale) {
  const tree = await getCategoryTree(locale);
  for (const root of tree) {
    if (root.slug === slug) return { node: root, parent: null as CategoryNode | null };
    const child = root.children.find((c) => c.slug === slug);
    if (child) return { node: child, parent: root };
  }
  return null;
}

export async function getCollection(slug: string, locale: Locale) {
  const c = await db.collection.findFirst({ where: { slug, isPublished: true }, include: { translations: tWhere(locale) } });
  if (!c) return null;
  const t = pickT(c.translations, locale);
  return { id: c.id, slug: c.slug, imageUrl: c.imageUrl, name: t?.name ?? c.slug, description: t?.description ?? "", seoTitle: t?.seoTitle, seoDescription: t?.seoDescription };
}

export async function listCollections(locale: Locale) {
  try {
    const rows = await db.collection.findMany({ where: { isPublished: true }, include: { translations: tWhere(locale) }, orderBy: { sortOrder: "asc" } });
    return rows.map((c) => ({ slug: c.slug, imageUrl: c.imageUrl, name: pickT(c.translations, locale)?.name ?? c.slug }));
  } catch {
    return [];
  }
}

// ───────────── Product detail ─────────────

export const getProduct = cache(async (slug: string, locale: Locale) => {
  const p = await db.product.findFirst({
    where: { slug, status: "PUBLISHED" },
    include: {
      translations: tWhere(locale),
      images: { orderBy: { sortOrder: "asc" } },
      videos: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
      variants: { where: { isActive: true }, orderBy: { sortOrder: "asc" } },
      category: { include: { translations: tWhere(locale), parent: { include: { translations: tWhere(locale) } } } },
      reviews: { where: { status: "APPROVED" }, orderBy: { createdAt: "desc" }, take: 20 },
    },
  });
  if (!p) return null;
  const t = pickT(p.translations, locale);
  const num = (d: Prisma.Decimal | null) => (d == null ? null : Number(d));
  const ratings = p.reviews.map((r) => r.rating);
  return {
    ...p,
    t: {
      name: t?.name ?? p.slug, shortDescription: t?.shortDescription ?? "", description: t?.description ?? "", story: t?.story ?? "",
      craftsmanship: t?.craftsmanship ?? "", materials: t?.materials ?? "", careInstructions: t?.careInstructions ?? "",
      manufacturingDetails: t?.manufacturingDetails ?? "", seoTitle: t?.seoTitle, seoDescription: t?.seoDescription,
    },
    dims: { width: num(p.widthCm), depth: num(p.depthCm), height: num(p.heightCm), diameter: num(p.diameterCm), weight: num(p.weightKg) },
    categoryName: p.category ? pickT(p.category.translations, locale)?.name ?? p.category.slug : null,
    parentCategory: p.category?.parent ? { slug: p.category.parent.slug, name: pickT(p.category.parent.translations, locale)?.name ?? p.category.parent.slug } : null,
    rating: ratings.length ? { average: ratings.reduce((a, b) => a + b, 0) / ratings.length, count: ratings.length } : null,
  };
});
export type ProductDetail = NonNullable<Awaited<ReturnType<typeof getProduct>>>;

export async function relatedProducts(productId: string, categoryId: string | null, type: ProductType, locale: Locale) {
  const rows = await db.product.findMany({
    where: { status: "PUBLISHED", id: { not: productId }, OR: [{ categoryId: categoryId ?? undefined }, { type }] },
    include: cardInclude(locale), orderBy: [{ isFeatured: "desc" }, { salesCount: "desc" }], take: 4,
  });
  return rows.map((r) => toCard(r, locale));
}

/** Latest approved, well-rated reviews of published products, for the homepage. Real customer content only. */
export async function latestReviews(locale: Locale, take = 10) {
  const rows = await db.review.findMany({
    where: { status: "APPROVED", rating: { gte: 4 }, product: { status: "PUBLISHED" } },
    orderBy: { createdAt: "desc" },
    take,
    select: { id: true, authorName: true, rating: true, title: true, body: true, verifiedPurchase: true, product: { select: { slug: true, translations: true } } },
  });
  return rows.map((r) => ({
    id: r.id, authorName: r.authorName, rating: r.rating, title: r.title, body: r.body, verified: r.verifiedPurchase,
    productSlug: r.product.slug, productName: pickT(r.product.translations, locale)?.name ?? r.product.slug,
  }));
}

/** Published products per category slug; a top-level category also counts its subcategories' products. */
export const categoryProductCounts = cache(async (): Promise<Record<string, number>> => {
  try {
    const [rows, cats] = await Promise.all([
      db.product.groupBy({ by: ["categoryId"], where: { status: "PUBLISHED", categoryId: { not: null } }, _count: true }),
      db.category.findMany({ select: { id: true, slug: true, parentId: true } }),
    ]);
    const byId = new Map(cats.map((c) => [c.id, c]));
    const out: Record<string, number> = {};
    for (const r of rows) {
      let c = r.categoryId ? byId.get(r.categoryId) : undefined;
      while (c) { out[c.slug] = (out[c.slug] ?? 0) + r._count; c = c.parentId ? byId.get(c.parentId) : undefined; }
    }
    return out;
  } catch {
    return {};
  }
});
