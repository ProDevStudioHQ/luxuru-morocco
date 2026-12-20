import type { Metadata } from "next";
import { env } from "@/lib/env";
import { locales, type Locale } from "@/lib/i18n/config";
import type { BrandSettings, ContactSettings, SocialSettings } from "@/lib/services/settings";
import { tr } from "@/lib/services/settings";
import { logoOf } from "@/lib/brand";
import { toMajorString, decimalsFor } from "@/lib/money";

/** Canonical + hreflang alternates for a locale-independent path (e.g. "/shop"). */
export function alternates(locale: Locale, path: string): Metadata["alternates"] {
  const p = path === "/" ? "" : path;
  return {
    canonical: `${env.siteUrl}/${locale}${p}`,
    languages: { ...Object.fromEntries(locales.map((l) => [l, `${env.siteUrl}/${l}${p}`])), "x-default": `${env.siteUrl}/en${p}` },
  };
}

export const absUrl = (u: string) => (/^https?:\/\//.test(u) ? u : `${env.siteUrl}${u.startsWith("/") ? "" : "/"}${u}`);

/** JSON-LD script. `<` is escaped so content can never close the script tag. */
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

export function organizationLd(brand: BrandSettings, social: SocialSettings, contact: ContactSettings) {
  const sameAs = [social.instagram, social.facebook, social.pinterest, social.tiktok, social.youtube].filter(Boolean);
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: brand.name,
    ...(brand.legalName ? { legalName: brand.legalName } : {}),
    url: env.siteUrl,
    logo: absUrl(logoOf(brand.logoUrl)),
    description: tr(brand.description, "en"),
    ...(sameAs.length ? { sameAs } : {}),
    ...(contact.email || contact.phone ? { contactPoint: [{ "@type": "ContactPoint", contactType: "customer service", ...(contact.email ? { email: contact.email } : {}), ...(contact.phone ? { telephone: contact.phone } : {}), availableLanguage: ["English", "French", "Arabic"] }] } : {}),
  };
}

export function breadcrumbLd(items: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: absUrl(it.url) })),
  };
}

export function productLd(p: {
  name: string; description: string; url: string; images: string[]; sku: string; brand: string; price: number; currency: string;
  inStock: boolean; material?: string | null; color?: string | null; rating?: { average: number; count: number } | null; countryOfOrigin?: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.description,
    sku: p.sku,
    image: p.images.map(absUrl),
    brand: { "@type": "Brand", name: p.brand },
    ...(p.material ? { material: p.material } : {}),
    ...(p.color ? { color: p.color } : {}),
    ...(p.countryOfOrigin ? { countryOfOrigin: p.countryOfOrigin } : {}),
    offers: {
      "@type": "Offer",
      url: absUrl(p.url),
      priceCurrency: p.currency,
      price: toMajorString(p.price, decimalsFor(p.currency)),
      availability: p.inStock ? "https://schema.org/InStock" : "https://schema.org/MadeToOrder",
      itemCondition: "https://schema.org/NewCondition",
    },
    ...(p.rating && p.rating.count > 0 ? { aggregateRating: { "@type": "AggregateRating", ratingValue: p.rating.average.toFixed(1), reviewCount: p.rating.count } } : {}),
  };
}
