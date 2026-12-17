import { notFound, permanentRedirect } from "next/navigation";
import { isLocale, lp } from "@/lib/i18n/config";
import { findCategory } from "@/lib/services/catalog";

/** /categories/living-room/sofas-couches → /shop/sofas-couches, only when the subcategory belongs to that category. */
export default async function SubcategoryAlias({ params }: { params: Promise<{ locale: string; category: string; subcategory: string }> }) {
  const { locale, category, subcategory } = await params;
  if (!isLocale(locale)) notFound();
  const found = await findCategory(subcategory, locale);
  if (!found || found.parent?.slug !== category) notFound();
  permanentRedirect(lp(locale, `/shop/${subcategory}`));
}
