import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, lp, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { listJournal } from "@/lib/services/cms";
import { alternates } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return { title: (await getDictionary(locale)).nav.journal, alternates: alternates(locale, "/journal") };
}

export default async function JournalPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale = raw as Locale;
  const [d, posts] = await Promise.all([getDictionary(locale), listJournal(locale).catch(() => [])]);
  return (
    <div className="container-lm py-16 sm:py-24">
      <h1 className="h1">{d.nav.journal}</h1>
      {posts.length === 0 ? <p className="mt-6 text-muted">—</p> : (
        <ul className="mt-14 grid gap-12 md:grid-cols-2 lg:grid-cols-3">
          {posts.map((p) => (
            <li key={p.id} className="border-t border-line pt-6">
              <p className="eyebrow">{p.createdAt.toISOString().slice(0, 10)}</p>
              <h2 className="mt-3 font-serif text-3xl"><Link href={lp(locale, `/${p.slug}`)} className="link-quiet">{p.title}</Link></h2>
              {p.seoDescription && <p className="mt-3 text-sm text-muted">{p.seoDescription}</p>}
              <Link href={lp(locale, `/${p.slug}`)} className="link-arrow mt-5">{d.common.readMore}</Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
