import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getPage } from "@/lib/services/cms";
import { alternates } from "@/lib/seo";
import { Markdown } from "@/components/ui/Markdown";

type P = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const page = await getPage(`journal/${slug}`, locale);
  return page ? { title: page.seoTitle || page.title, description: page.seoDescription ?? undefined, alternates: alternates(locale, `/journal/${slug}`), openGraph: { type: "article" } } : {};
}

export default async function JournalPost({ params }: P) {
  const { locale: raw, slug } = await params;
  if (!isLocale(raw)) notFound();
  const page = await getPage(`journal/${slug}`, raw as Locale);
  if (!page) notFound();
  return (
    <article className="container-narrow py-16 sm:py-24">
      <p className="eyebrow">{page.createdAt.toISOString().slice(0, 10)}</p>
      <h1 className="h1 mt-4">{page.title}</h1>
      <div className="mt-10"><Markdown source={page.body} /></div>
    </article>
  );
}
