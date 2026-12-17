import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, lp, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { getPage, splitSections } from "@/lib/services/cms";
import { getSetting } from "@/lib/services/settings";
import { alternates } from "@/lib/seo";
import { Markdown } from "@/components/ui/Markdown";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const page = await getPage("about", locale);
  return { title: page?.seoTitle || page?.title || "About", description: page?.seoDescription ?? undefined, alternates: alternates(locale, "/about") };
}

export default async function AboutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale = raw as Locale;
  const [page, about, d] = await Promise.all([getPage("about", locale), getSetting("about"), getDictionary(locale)]);
  if (!page) notFound();
  const cut = page.body.search(/^## /m);
  const introText = (cut === -1 ? page.body : page.body.slice(0, cut)).trim();
  const sections = cut === -1 ? [] : splitSections(page.body.slice(cut));
  return (
    <>
      <section className="container-lm pt-4 sm:pt-6">
        <div className="relative isolate flex min-h-[60svh] items-end overflow-hidden rounded-[var(--radius-lg)] bg-night text-white">
          <Image src={about.heroImageUrl} alt="" fill priority sizes="(min-width:1400px) 1400px, 100vw" className="-z-10 object-cover" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/75 via-black/20 to-transparent" aria-hidden />
          <div className="px-6 pb-12 pt-32 sm:px-12 sm:pb-16">
            <p className="inline-flex rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-sm">{d.nav.story}</p>
            <h1 className="display mt-4 max-w-4xl animate-rise text-balance">{page.title}</h1>
          </div>
        </div>
      </section>
      {introText && <div className="container-narrow py-16 text-center text-xl font-medium leading-relaxed text-ink/85 sm:py-20 sm:text-2xl"><Markdown source={introText} className="!text-inherit [&_p]:!text-[length:inherit]" /></div>}
      {sections.map((s, i) => (
        <section key={i} className="container-lm grid items-center gap-10 py-16 lg:grid-cols-2 lg:gap-20">
          <div className={`frame aspect-[4/5] rounded-[var(--radius-lg)] ${i % 2 ? "lg:order-2" : ""}`}>
            {about.sectionImages[i % Math.max(1, about.sectionImages.length)] && <Image src={about.sectionImages[i % about.sectionImages.length]} alt="" fill sizes="(min-width:1024px) 50vw, 100vw" className="object-cover" />}
          </div>
          <div>
            <p className="eyebrow">{String(i + 1).padStart(2, "0")}</p>
            <h2 className="h2 mt-4">{s.title}</h2>
            <div className="mt-6"><Markdown source={s.body} /></div>
          </div>
        </section>
      ))}
      <section className="bg-sand/50 py-20 text-center">
        <Link href={lp(locale, "/shop")} className="btn-primary">{d.common.explore}</Link>
      </section>
    </>
  );
}
