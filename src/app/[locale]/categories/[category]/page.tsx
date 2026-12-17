import { notFound, permanentRedirect } from "next/navigation";
import { isLocale, lp } from "@/lib/i18n/config";
import { findCategory } from "@/lib/services/catalog";

/** /categories/living-room → /shop/living-room (one canonical page per category, with filters and sort). */
export default async function CategoryAlias({ params }: { params: Promise<{ locale: string; category: string }> }) {
  const { locale, category } = await params;
  if (!isLocale(locale)) notFound();
  const found = await findCategory(category, locale);
  if (!found || found.parent) notFound();
  permanentRedirect(lp(locale, `/shop/${category}`));
}
