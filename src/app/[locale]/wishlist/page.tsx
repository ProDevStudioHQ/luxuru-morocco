import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, lp, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { wishlistProductIds } from "@/lib/services/wishlist";
import { productsByIds } from "@/lib/services/catalog";
import { ProductGrid } from "@/components/catalog/ProductCard";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return { title: (await getDictionary(locale)).wishlist.title, robots: { index: false } };
}

export default async function WishlistPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale = raw as Locale;
  const d = await getDictionary(locale);
  const products = await productsByIds(await wishlistProductIds(), locale);
  return (
    <div className="container-lm py-14 sm:py-20">
      <h1 className="h1">{d.wishlist.title}</h1>
      {products.length ? <div className="mt-12"><ProductGrid products={products} /></div> : (
        <div className="py-24 text-center"><p className="text-muted">{d.wishlist.empty}</p><Link href={lp(locale, "/shop")} className="btn-primary mt-8">{d.cart.continueShopping}</Link></div>
      )}
    </div>
  );
}
