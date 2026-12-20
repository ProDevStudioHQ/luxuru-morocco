import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { fmt, intlLocale, isLocale, lp, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { getProduct, relatedProducts } from "@/lib/services/catalog";
import { getSetting, whatsappNumber } from "@/lib/services/settings";
import { geoCountry } from "@/lib/security/request";
import { countryName } from "@/lib/countries";
import { env } from "@/lib/env";
import { alternates, JsonLd, productLd } from "@/lib/seo";
import { Breadcrumbs } from "@/components/catalog/Breadcrumbs";
import { ProductGrid } from "@/components/catalog/ProductCard";
import { ProductViewTracker } from "@/components/catalog/ViewTracker";
import { photoRatio } from "@/lib/services/photo-shape";
import { Gallery, type GalleryItem } from "@/components/product/Gallery";
import { PurchasePanel } from "@/components/product/PurchasePanel";
import { QuoteForm } from "@/components/product/QuoteForm";
import { TradeQuoteForm } from "@/components/trade/TradeForms";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { ReviewForm } from "@/components/product/ReviewForm";
import { RecentlyViewed } from "@/components/product/RecentlyViewed";
import { Markdown } from "@/components/ui/Markdown";
import { Icon } from "@/components/ui/Icon";

type P = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const p = await getProduct(slug, locale).catch(() => null);
  if (!p) return {};
  const img = p.images[0];
  return {
    title: p.t.seoTitle || p.t.name,
    description: p.t.seoDescription || p.t.shortDescription || p.t.description.slice(0, 160),
    alternates: alternates(locale, `/product/${slug}`),
    openGraph: { type: "website", title: p.t.name, images: img ? [{ url: img.url, alt: img.alt || p.t.name, width: img.width ?? undefined, height: img.height ?? undefined }] : undefined },
    twitter: { card: "summary_large_image", title: p.t.name },
    robots: p.isDemo ? { index: false } : undefined,
  };
}

export default async function ProductPage({ params }: P) {
  const { locale: raw, slug } = await params;
  if (!isLocale(raw)) notFound();
  const locale = raw as Locale;
  const [p, d, wa, store, geo, user] = await Promise.all([getProduct(slug, locale), getDictionary(locale), whatsappNumber(), getSetting("store"), geoCountry(), getCurrentUser()]);
  // B2B: approved trade accounts get a project-quote form; everyone else a link to the trade program.
  const trade = user ? await db.tradeAccount.findUnique({ where: { userId: user.id }, select: { status: true, country: true } }) : null;
  const isTrade = trade?.status === "APPROVED";
  if (!p) notFound();
  const brand = await getSetting("brand");
  const related = await relatedProducts(p.id, p.categoryId, p.type, locale);

  const gallery: GalleryItem[] = await Promise.all(p.images.map(async (i) => {
    const ratio = await photoRatio(i.url);
    return { url: i.url, alt: i.alt || p.t.name, kind: i.kind, width: ratio ?? i.width, height: ratio ? 1 : i.height };
  }));
  // Videos follow the main photo, in the admin's order. (Legacy single `videoUrl` only if no videos exist.)
  const videos: GalleryItem[] = (p.videos.length ? p.videos : p.videoUrl ? [{ url: p.videoUrl, title: "" }] : [])
    .map((v, i, all) => ({ url: v.url, alt: v.title || `${p.t.name} — ${d.product.video}${all.length > 1 ? ` ${i + 1}` : ""}`, kind: "VIDEO" as const }));
  gallery.splice(Math.min(1, gallery.length), 0, ...videos);

  const variants = p.variants.map((v) => ({ id: v.id, sku: v.sku, title: v.title, options: (v.options ?? {}) as Record<string, string>, price: v.price ?? p.basePrice, stock: v.stock, allowBackorder: v.allowBackorder, isDefault: v.isDefault }));
  const inStock = variants.some((v) => v.stock > 0);
  const nf = new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: 1 });
  const cm = (n: number | null) => (n == null ? null : `${nf.format(n)} cm`);
  const dims: [string, string | null][] = [
    [d.product.dimensions, [p.dims.diameter != null ? `Ø ${cm(p.dims.diameter)}` : null, p.dims.width != null && p.dims.depth != null ? `${nf.format(p.dims.width)} × ${nf.format(p.dims.depth)} cm` : cm(p.dims.width), p.dims.height != null ? `H ${cm(p.dims.height)}` : null].filter(Boolean).join(" · ") || null],
    [d.product.weight, p.dims.weight != null ? `${nf.format(p.dims.weight)} kg` : null],
    [d.product.material, p.material],
    [d.product.color, p.color],
    [d.product.style, p.style],
    [d.product.orientation, p.type === "ART" ? p.orientation : null],
    [d.product.origin, countryName(p.countryOfOrigin, locale)],
  ];
  const sections: [string, string][] = ([
    [d.product.story, p.t.story], [d.product.craftsmanship, p.t.craftsmanship], [d.product.materials, p.t.materials],
    [d.product.manufacturing, p.t.manufacturingDetails], [d.product.care, p.t.careInstructions],
  ] as [string, string][]).filter(([, v]) => v && v.trim());

  const crumbs = [{ name: d.catalog.breadcrumbHome, href: lp(locale) }];
  if (p.parentCategory) crumbs.push({ name: p.parentCategory.name, href: lp(locale, `/shop/${p.parentCategory.slug}`) });
  if (p.category) crumbs.push({ name: p.categoryName!, href: lp(locale, `/shop/${p.category.slug}`) });
  crumbs.push({ name: p.t.name, href: lp(locale, `/product/${p.slug}`) });

  return (
    <>
      <ProductViewTracker productId={p.id} />
      <JsonLd data={productLd({
        name: p.t.name, description: p.t.shortDescription || p.t.description, url: lp(locale, `/product/${p.slug}`), images: p.images.map((i) => i.url),
        sku: variants[0]?.sku ?? p.slug, brand: brand.name, price: Math.min(...variants.map((v) => v.price)), currency: env.baseCurrency,
        inStock, material: p.material, color: p.color, rating: p.rating, countryOfOrigin: p.countryOfOrigin,
      })} />
      <div className="container-lm pt-6 pb-4"><Breadcrumbs items={crumbs} /></div>

      <div className="container-lm grid grid-cols-1 gap-10 pb-20 lg:grid-cols-12 lg:gap-16">
        <div className="min-w-0 lg:col-span-7"><Gallery items={gallery} /></div>
        <div className="min-w-0 lg:col-span-5">
          <div className="lg:sticky lg:top-36">
            <div className="flex flex-wrap gap-1.5">
              {p.isDemo && <span className="badge-accent">{d.common.demo}</span>}
              {p.isHandmade && <span className="badge border border-line">{d.catalog.badgeHandmade}</span>}
              {p.isLimitedEdition && p.editionSize && <span className="badge-dark">{fmt(d.product.editionOf, { size: p.editionSize })}</span>}
              {p.isExclusive && <span className="badge-dark">{d.catalog.badgeExclusive}</span>}
            </div>
            <h1 className="mt-3 text-balance text-[1.75rem] leading-tight sm:text-4xl">{p.t.name}</h1>
            {p.t.shortDescription && <p className="mt-4 text-[1.0625rem] leading-relaxed text-muted">{p.t.shortDescription}</p>}
            {p.rating && <p className="mt-3 flex items-center gap-1 text-sm text-ink"><Icon name="star" size={16} className="fill-[#e8a33d] stroke-[#e8a33d]" />{p.rating.average.toFixed(1)} <span className="text-muted">({p.rating.count})</span></p>}
            <div className="mt-8">
              <PurchasePanel productId={p.id} variants={variants} compareAtPrice={p.compareAtPrice} isQuoteOnly={p.isQuoteOnly} whatsapp={wa} productName={p.t.name} defaultCountry={geo} lowStockThreshold={store.lowStockThreshold} />
            </div>
            {p.allowCustomSize && !p.isQuoteOnly && (
              <details className="group mt-6 rounded-2xl border border-line bg-surface">
                <summary className="flex cursor-pointer list-none items-center gap-3 p-4 font-semibold [&::-webkit-details-marker]:hidden">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-tint text-primary-ink"><Icon name="ruler" size={17} /></span>
                  <span className="flex-1">{d.product.customSize}<span className="block text-sm font-normal text-muted">{d.product.customSizeCta}</span></span>
                  <Icon name="plus" size={18} className="transition-transform group-open:rotate-45" />
                </summary>
                <div className="border-t border-line p-4">
                  <p className="mb-5 text-sm text-muted">{d.product.customSizeIntro}</p>
                  <QuoteForm productId={p.id} fields={[]} sizes={p.type === "ART" ? ["Width", "Height"] : p.dims.diameter != null ? ["Diameter", "Height"] : ["Width", "Depth", "Height"]} />
                </div>
              </details>
            )}
            {(p.isFragile || p.isOversized) && (
              <ul className="mt-6 space-y-2 text-sm text-muted">
                {p.isFragile && <li className="flex gap-2"><Icon name="package" size={18} className="shrink-0" />{d.product.fragile}</li>}
                {p.isOversized && <li className="flex gap-2"><Icon name="truck" size={18} className="shrink-0" />{d.product.oversized}</li>}
              </ul>
            )}
            <p className="mt-4 text-xs text-muted">{d.product.taxesNotice}</p>
            {isTrade ? (
              <a href="#trade-quote" className="mt-5 flex items-center gap-3 rounded-2xl border border-primary/40 bg-tint p-4 text-sm font-semibold text-primary-ink transition-colors hover:bg-tint-deep">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-on-primary"><Icon name="briefcase" size={17} /></span>
                <span className="flex-1">{d.trade.quoteTitle}</span><Icon name="arrowRight" size={16} className="flip-rtl" />
              </a>
            ) : (
              <Link href={lp(locale, "/trade")} className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-muted transition-colors hover:text-primary-ink">
                <Icon name="briefcase" size={16} />{d.trade.tradeCta}<Icon name="arrowRight" size={14} className="flip-rtl" />
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Details */}
      <section className="border-t border-line bg-sand/60" aria-label={d.product.details}>
        <div className="container-lm grid grid-cols-1 gap-14 py-20 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-7">
            {p.t.description && <><h2 className="h3 mb-4">{d.product.description}</h2><Markdown source={p.t.description} /></>}
            {sections.map(([title, body]) => (
              <details key={title} className="group border-b border-line py-5" open={title === d.product.story}>
                <summary className="flex list-none items-center justify-between text-lg font-semibold [&::-webkit-details-marker]:hidden">{title}<Icon name="plus" size={18} className="transition-transform group-open:rotate-45" /></summary>
                <div className="mt-3"><Markdown source={body} /></div>
              </details>
            ))}
            <details className="group border-b border-line py-5">
              <summary className="flex list-none items-center justify-between text-lg font-semibold [&::-webkit-details-marker]:hidden">{d.product.shippingReturns}<Icon name="plus" size={18} className="transition-transform group-open:rotate-45" /></summary>
              <p className="mt-3 text-[0.9875rem] text-ink/90">{d.product.taxesNotice} <Link href={lp(locale, "/pages/shipping")} className="link">{d.footer.shipping}</Link> · <Link href={lp(locale, "/pages/returns")} className="link">{d.footer.returns}</Link> · <Link href={lp(locale, "/pages/customs")} className="link">{d.footer.customs}</Link></p>
            </details>
          </div>
          <aside className="min-w-0 lg:col-span-5">
            <h2 className="mb-3 text-lg font-semibold">{d.product.details}</h2>
            <dl className="divide-y divide-line rounded-[var(--radius-md)] bg-surface px-5 text-sm shadow-soft">
              {dims.filter(([, v]) => v).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-6 py-3"><dt className="text-muted">{k}</dt><dd className="text-end">{v}</dd></div>
              ))}
              <div className="flex justify-between gap-6 py-3"><dt className="text-muted">{d.product.sku}</dt><dd>{variants[0]?.sku}</dd></div>
            </dl>
          </aside>
        </div>
      </section>

      {isTrade && (
        <section id="trade-quote" className="container-narrow scroll-mt-40 pt-20" aria-labelledby="trade-quote-title">
          <p className="eyebrow">{d.trade.eyebrow}</p>
          <h2 id="trade-quote-title" className="h2 mt-2">{d.trade.quoteTitle}</h2>
          <p className="mt-3 mb-10 text-muted">{d.trade.quoteIntro}</p>
          <TradeQuoteForm productId={p.id} defaultCountry={trade?.country ?? geo} />
        </section>
      )}

      {p.isQuoteOnly && (
        <section id="quote" className="container-narrow scroll-mt-40 py-20">
          <h2 className="h2">{d.product.quoteTitle}</h2>
          <p className="mt-3 mb-10 text-muted">{d.product.quoteIntro}</p>
          <QuoteForm productId={p.id} fields={(Array.isArray(p.quoteOptions) ? p.quoteOptions : []) as { name: string; choices?: string[] }[]} />
        </section>
      )}

      {/* Reviews */}
      <section className="container-lm py-20" aria-labelledby="reviews-title">
        <h2 id="reviews-title" className="h3">{d.product.reviews}</h2>
        {p.reviews.length === 0 ? <p className="mt-4 text-muted">{d.product.noReviews}</p> : (
          <ul className="mt-8 grid gap-8 md:grid-cols-2">
            {p.reviews.map((r) => (
              <li key={r.id} className="border-t border-line pt-6">
                <p className="flex gap-0.5 text-[#e8a33d]" aria-label={`${r.rating}/5`}>{Array.from({ length: 5 }, (_, i) => <Icon key={i} name="star" size={14} className={i < r.rating ? "fill-gold" : ""} />)}</p>
                {r.title && <p className="mt-3 font-serif text-xl">{r.title}</p>}
                <p className="mt-2 text-sm leading-relaxed">{r.body}</p>
                <p className="mt-3 text-xs text-muted">{r.authorName}{r.verifiedPurchase && " · ✓"}</p>
              </li>
            ))}
          </ul>
        )}
        <ReviewForm productId={p.id} />
      </section>

      {related.length > 0 && (
        <section className="border-t border-line bg-surface py-20" aria-labelledby="related-title">
          <div className="container-lm">
            <h2 id="related-title" className="h3 mb-10">{d.product.related}</h2>
            <ProductGrid products={related} />
          </div>
        </section>
      )}
      <RecentlyViewed excludeId={p.id} />
    </>
  );
}
