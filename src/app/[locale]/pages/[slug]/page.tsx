import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { getPage } from "@/lib/services/cms";
import { alternates } from "@/lib/seo";
import { Markdown } from "@/components/ui/Markdown";

type P = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const page = await getPage(slug, locale);
  return page ? { title: page.seoTitle || page.title, description: page.seoDescription ?? undefined, alternates: alternates(locale, `/pages/${slug}`) } : {};
}

export default async function ContentPageView({ params }: P) {
  const { locale: raw, slug } = await params;
  if (!isLocale(raw) || slug.includes("/")) notFound();
  const locale = raw as Locale;
  const [page, d] = await Promise.all([getPage(slug, locale), getDictionary(locale)]);
  if (!page) notFound();
  return (
    <article className="container-narrow py-16 sm:py-24">
      <h1 className="h1">{page.title}</h1>
      <p className="mt-3 text-xs text-muted">{page.updatedAt.toISOString().slice(0, 10)}</p>
      {page.needsReview && <p className="notice-warn mt-8" role="note">{d.legal.reviewBanner}</p>}
      <div className="mt-10"><Markdown source={page.body} /></div>
    </article>
  );
}
