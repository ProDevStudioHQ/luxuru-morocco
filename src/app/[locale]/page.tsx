import { photoRatio } from "@/lib/services/photo-shape";
import type { Metadata } from "next";
import { Fragment, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { isLocale, lp, fmt, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { getSetting, tr, HOME_SECTIONS, type HomeSection } from "@/lib/services/settings";
import { categoryProductCounts, getCategoryTree, homeShelves, latestReviews, listProducts, productsBySlugs, type ProductCard } from "@/lib/services/catalog";
import { alternates } from "@/lib/seo";
import { activeBlocks, pageOrder } from "@/lib/home-blocks";
import { HomeBlock } from "@/components/home/HomeBlock";
import { Icon, type IconName } from "@/components/ui/Icon";
import { ProductTabs } from "@/components/home/ProductTabs";
import { ProductRail } from "@/components/home/ProductRail";
import { CategoryBento } from "@/components/catalog/CategoryBento";
import { HeroSlides } from "@/components/home/HeroSlides";
import { Markdown } from "@/components/ui/Markdown";
import { Reveal } from "@/components/home/Reveal";

export const revalidate = 300;
/** Outside the component: dates of added parts are checked each time the page is rebuilt. */
const currentTime = () => Date.now();

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const home = await getSetting("homepage");
  return {
    description: tr(home.hero.subtitle, locale),
    alternates: alternates(locale, "/"),
    openGraph: { images: [{ url: home.hero.imageUrl }] },
  };
}

/** "Why Luxury Moroccan" → "Why Luxury <em>Moroccan</em>": the last word in italic amber, as in the hero. */
function AccentLast({ text, tone = "ink" }: { text: string; tone?: "ink" | "glow" }) {
  const i = text.trimEnd().lastIndexOf(" ");
  if (i < 0) return <>{text}</>;
  return <>{text.slice(0, i + 1)}<span className={tone === "glow" ? "accent-word" : "accent-word-ink"}>{text.slice(i + 1)}</span></>;
}

const safeHref = (locale: Locale, href: string) => (href.startsWith("/") ? lp(locale, href) : href);
const WHY_ICONS: IconName[] = ["hand", "gem", "shield", "globe"];
const HOW = [
  { key: "how1", icon: "grid" },
  { key: "how2", icon: "globe" },
  { key: "how3", icon: "lock" },
  { key: "how4", icon: "truck" },
] as const satisfies readonly { key: string; icon: IconName }[];
/** Categories on the home page, and products shown for each. */
const HOME_CATEGORIES = 6, PER_CATEGORY = 4;
const FAQ = [1, 2, 3, 4, 5, 6] as const;
/** Gradient icon tiles (decorative; icons are aria-hidden). */
const TONES = [
  "bg-[linear-gradient(135deg,#f0b65a,#a86f1f)] text-white shadow-[0_8px_20px_-8px_rgb(227_160_60/0.7)]",
  "bg-[linear-gradient(135deg,#d67a4e,#8f4122)] text-white shadow-[0_8px_20px_-8px_rgb(181_86_47/0.7)]",
  "bg-[linear-gradient(135deg,#f3cf8e,#6b5a3e)] text-white shadow-[0_8px_20px_-8px_rgb(201_140_70/0.7)]",
  "bg-[linear-gradient(135deg,#fbbf24,#d97706)] text-white shadow-[0_8px_20px_-8px_rgb(217_119_6/0.7)]",
];

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale = raw as Locale;
  const [d, home, social, brand] = await Promise.all([getDictionary(locale), getSetting("homepage"), getSetting("social"), getSetting("brand")]);
  let shelves = { bestSellers: [] as ProductCard[], featured: [] as ProductCard[], newArrivals: [] as ProductCard[], exclusive: [] as ProductCard[], limited: [] as ProductCard[] };
  let curated: ProductCard[] = [];
  try {
    [shelves, curated] = await Promise.all([homeShelves(locale), productsBySlugs(home.featuredProductSlugs, locale)]);
  } catch (e) {
    console.error("[home] catalog unavailable", e);
  }
  const tabs = [
    curated.length ? { key: "curated", label: d.home.featuredTitle, products: curated } : shelves.featured.length ? { key: "featured", label: d.home.featuredTitle, products: shelves.featured } : null,
    shelves.bestSellers.length ? { key: "best", label: d.home.bestSellers, products: shelves.bestSellers } : null,
    shelves.newArrivals.length ? { key: "new", label: d.home.newArrivals, products: shelves.newArrivals } : null,
    shelves.exclusive.length ? { key: "exclusive", label: d.home.exclusive, products: shelves.exclusive } : null,
    shelves.limited.length ? { key: "limited", label: d.home.limited, products: shelves.limited } : null,
  ].filter(Boolean) as { key: string; label: string; products: ProductCard[] }[];
  const h = home.hero;
  // Blocks switched off in the dashboard (Home page → Sections).
  const off = new Set(home.hiddenSections);
  const show = (k: HomeSection) => (k === "promo" ? home.promo.enabled && !!tr(home.promo.title, locale) : !off.has(k));
  const added = activeBlocks(home.blocks, currentTime()).filter((b) => !off.has(b.id));
  const order = pageOrder(home.sectionOrder, HOME_SECTIONS, added).filter((k) => !(HOME_SECTIONS as readonly string[]).includes(k) || show(k as HomeSection));
  const before = (k: string) => order[order.indexOf(k) - 1];
  const tree = await getCategoryTree(locale).catch(() => []);
  const counts = await categoryProductCounts();

  // Chosen in the dashboard (order and products); otherwise the first six main categories.
  const chosen = home.categories.map((c) => ({ cat: tree.find((t) => t.slug === c.slug), slugs: c.productSlugs })).filter((c): c is { cat: (typeof tree)[number]; slugs: string[] } => !!c.cat);
  const homeCats = (chosen.length ? chosen : tree.map((cat) => ({ cat, slugs: [] as string[] }))).slice(0, HOME_CATEGORIES);
  const rooms = homeCats.map((c) => c.cat);
  const railFor = async ({ cat, slugs }: (typeof homeCats)[number]) => {
    if (!counts[cat.slug]) return null;
    try {
      const [picked, auto] = await Promise.all([
        productsBySlugs(slugs.filter(Boolean), locale),
        listProducts({ categorySlug: cat.slug, sort: "featured", pageSize: PER_CATEGORY * 2 }, locale),
      ]);
      // Each chosen product keeps its place; empty places take the category's next products.
      const rest = auto.items.filter((x) => !picked.some((y) => y.id === x.id));
      const items = Array.from({ length: PER_CATEGORY }, (_, i) => picked.find((x) => x.slug === slugs[i]) ?? rest.shift()).filter((x): x is ProductCard => !!x);
      return items.length ? { cat, items, total: auto.total } : null;
    } catch {
      return null;
    }
  };
  const rails = (await Promise.all(homeCats.map(railFor))).filter((r) => r !== null);
  const photos = await Promise.all([...new Set([h.imageUrl, ...h.slides])].filter(Boolean).map(async (src) => ({ src, ratio: await photoRatio(src) })));
  const faq = home.faq.map((x) => ({ q: tr(x.q, locale), a: tr(x.a, locale) })).filter((x) => x.q && x.a);
  const reviews = await latestReviews(locale).catch(() => []);
  const slideSeconds = Math.min(30, Math.max(2, Number(h.slideSeconds) || 5));
  const words = tr(h.title, locale).split(/\s+/).filter(Boolean);
  const gradFrom = words.length > 1 ? words.length - 1 : words.length;

  // The dashboard decides which blocks show and in what order.
  const blocks: Record<string, ReactNode> = {
      /* Hero: its own block under the menu bar. The frame takes the shape of each photo, so it is shown
          whole without bars, with the headline beside it on desktop and below it on phones — no text on the photo. */
      hero: h.layout !== "split" ? (
        <section className={order[0] === "hero" ? "pt-3 sm:pt-4" : "pt-12 sm:pt-16"} aria-labelledby="hero-title">
          {/* Only photos on screen; the headline stays for Google and screen readers. */}
          <h1 id="hero-title" className="sr-only">{tr(h.title, locale)}</h1>
          <div className={h.size === "screen" ? "" : "container-lm"}><HeroSlides full={h.size} photos={photos} alt={tr(h.imageAlt, locale)} seconds={slideSeconds} /></div>
          {tr(h.primaryLabel, locale) && (
            <div className="flex justify-center px-4 pt-5 sm:pt-6">
              <Link href={safeHref(locale, h.primaryHref)} className="btn-primary min-h-13 px-8 text-base sm:px-10">{tr(h.primaryLabel, locale)}<Icon name="arrowRight" size={17} className="flip-rtl" /></Link>
            </div>
          )}
        </section>
      ) : <section className={`container-lm ${order[0] === "hero" ? "pt-3 sm:pt-5" : "pt-12 sm:pt-16"}`} aria-labelledby="hero-title">
        <div className="grid items-center gap-7 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:gap-14">
          <HeroSlides photos={photos} alt={tr(h.imageAlt, locale)} seconds={slideSeconds} />
          <div className="lg:order-1">
            {tr(h.eyebrow, locale) && <p className="eyebrow animate-rise">{tr(h.eyebrow, locale)}</p>}
            <h1 id="hero-title" className="display mt-3 text-balance">
              {words.map((w, i) => (
                <Fragment key={i}>
                  <span className={`word-rise ${i >= gradFrom ? "accent-word-ink" : ""}`} style={{ "--d": `${140 + i * 80}ms` } as CSSProperties}>{w}</span>
                  {i < words.length - 1 ? " " : ""}
                </Fragment>
              ))}
            </h1>
            <p className="mt-5 max-w-xl animate-rise text-[1.0625rem] leading-relaxed text-muted sm:text-lg" style={{ animationDelay: `${220 + words.length * 80}ms` }}>{tr(h.subtitle, locale)}</p>
            <div className="mt-8 flex animate-rise flex-wrap gap-3" style={{ animationDelay: `${340 + words.length * 80}ms` }}>
              <Link href={safeHref(locale, h.primaryHref)} className="magnetic btn-primary transition-transform">{tr(h.primaryLabel, locale)}<Icon name="arrowRight" size={16} className="flip-rtl" /></Link>
              <Link href={safeHref(locale, h.secondaryHref)} className="btn-outline">{tr(h.secondaryLabel, locale)}</Link>
            </div>
            {tr(h.secondary, locale) && <p className="mt-8 font-mono text-xs leading-relaxed text-muted animate-rise" style={{ animationDelay: `${460 + words.length * 80}ms` }}>{tr(h.secondary, locale)}</p>}
          </div>
        </div>
      </section>,

      craft: show("craft") && <section className="container-lm pt-16 sm:pt-24" aria-labelledby="craft-title">
        <div className="bg-night-glow relative isolate overflow-hidden rounded-[32px] text-white">
        <div className="aurora opacity-60" aria-hidden />
        <div className="grid items-center gap-10 p-4 pb-10 sm:p-6 sm:pb-12 lg:grid-cols-2 lg:gap-16 lg:pb-6">
          <Reveal>
            <div className="glass rounded-[26px] p-2"><div className="frame aspect-[4/5] rounded-[20px] bg-primary sm:aspect-[5/4] lg:aspect-[4/5]">
              <div className="parallax absolute -inset-y-[8%] inset-x-0"><Image src={home.craft.imageUrl} alt={tr(home.craft.imageAlt, locale)} fill sizes="(min-width:1024px) 50vw, 100vw" className="object-cover" /></div>
            </div></div>
          </Reveal>
          <Reveal delay={120} className="px-2 sm:px-6 lg:pe-12 lg:ps-0">
            <p className="glass inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold text-glow"><Icon name="hand" size={13} />{d.home.aboutEyebrow}</p>
            <h2 id="craft-title" className="h1 mt-4 text-balance"><AccentLast text={tr(home.craft.title, locale)} tone="glow" /></h2>
            <p className="mt-5 max-w-xl text-[1.0625rem] leading-relaxed text-white/75">{tr(home.craft.body, locale)}</p>
            <dl className="mt-8 grid gap-3 sm:grid-cols-3">
              {home.craft.details.map((x, i) => (
                <div key={i} className="glass spotlight spotlight-dark rounded-[20px] p-4">
                  <span className={`mb-3 flex size-9 items-center justify-center rounded-xl ${TONES[i % TONES.length]}`}><Icon name={(["gem", "grid", "sparkle"] as IconName[])[i % 3]} size={16} /></span>
                  <dt className="text-[0.9375rem] font-semibold">{tr(x.title, locale)}</dt>
                  <dd className="mt-1 text-[0.8125rem] leading-relaxed text-white/65">{tr(x.body, locale)}</dd>
                </div>
              ))}
            </dl>
            <Link href={lp(locale, "/about")} className="btn-solid-light mt-8">{d.home.heroCtaSecondary}<Icon name="arrowRight" size={16} className="flip-rtl" /></Link>
          </Reveal>
        </div>
        </div>
      </section>,

      why: show("why") && home.why.length > 0 && (
        <section className={`container-lm ${before("why") === "craft" ? "" : "pt-16 sm:pt-24"}`} aria-label={d.home.whyEyebrow}>
          <Reveal as="ul" stagger className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {home.why.slice(0, 4).map((w, i) => (
              <li key={i} className="spotlight lift rounded-[24px] border border-line bg-surface p-5 sm:p-6">
                <span className={`flex size-11 items-center justify-center rounded-2xl ${TONES[i % TONES.length]}`}><Icon name={WHY_ICONS[i % 4]} size={20} /></span>
                <h3 className="mt-4 font-serif text-xl leading-snug">{tr(w.title, locale)}</h3>
                <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-muted">{tr(w.body, locale)}</p>
              </li>
            ))}
          </Reveal>
        </section>
      ),

      how: show("how") && <section className="container-lm pt-20 sm:pt-28" aria-labelledby="how-title">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div className="lg:sticky lg:top-40 lg:self-start">
            <p className="eyebrow">{d.home.howEyebrow}</p>
            <h2 id="how-title" className="h1 mt-3 text-balance"><AccentLast text={d.home.howTitle} /></h2>
            <p className="mt-5 max-w-lg text-[1.0625rem] leading-relaxed text-muted">{d.home.howBody}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={lp(locale, "/shop")} className="btn-primary">{d.nav.shopAll}<Icon name="arrowRight" size={16} className="flip-rtl" /></Link>
              <Link href={lp(locale, "/pages/shipping")} className="btn-outline"><Icon name="truck" size={16} />{d.footer.shipping}</Link>
            </div>
          </div>
          <ol className="relative space-y-4">
            <span className="absolute inset-y-8 start-[2.375rem] w-px bg-gradient-to-b from-primary via-glow to-accent opacity-40 sm:start-[3.25rem]" aria-hidden />
            {HOW.map((step, i) => (
              <Reveal key={step.key} delay={i * 60}>
                <li className="spotlight lift relative flex gap-4 rounded-[26px] border border-line bg-surface p-4 shadow-soft sm:gap-6 sm:p-6">
                  <span className={`relative z-10 flex size-11 shrink-0 items-center justify-center rounded-2xl sm:size-14 ${TONES[i % TONES.length]}`}><Icon name={step.icon} size={22} /></span>
                  <div className="min-w-0 pt-1">
                    <p className="text-xs font-semibold text-muted">{String(i + 1).padStart(2, "0")} / {String(HOW.length).padStart(2, "0")}</p>
                    <h3 className="mt-1 text-lg font-semibold tracking-tight sm:text-xl">{d.home[`${step.key}Title`]}</h3>
                    <p className="mt-1.5 leading-relaxed text-muted">{d.home[`${step.key}Body`]}</p>
                  </div>
                </li>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>,

      rooms: show("rooms") && rooms.length > 0 && (
        <section className="container-lm pt-20 sm:pt-28" aria-labelledby="rooms-title">
          <Reveal className="mb-8 flex flex-wrap items-end justify-between gap-4 sm:mb-10">
            <div>
              <p className="eyebrow">{d.home.categoriesEyebrow}</p>
              <h2 id="rooms-title" className="h1 mt-3 text-balance">{d.home.categoriesTitleA} <span className="accent-word-ink">{d.home.categoriesTitleB}</span></h2>
            </div>
            <Link href={lp(locale, "/categories")} className="btn-outline btn-sm">{d.home.categoriesAll}<Icon name="arrowRight" size={15} className="flip-rtl" /></Link>
          </Reveal>
          <CategoryBento categories={rooms} counts={counts} locale={locale} d={d} mobile="carousel" />
        </section>
      ),

      featured: show("featured") && tabs.length > 0 && (
        <section className="container-lm pt-20 sm:pt-28" aria-labelledby="featured-title">
          <div className="mb-6 flex items-end justify-between gap-4">
            <div>
              <p className="eyebrow">{d.nav.shop}</p>
              <h2 id="featured-title" className="h1 mt-2">{d.home.featuredTitle}</h2>
            </div>
            <Link href={lp(locale, "/shop")} className="link-arrow hidden shrink-0 sm:inline-flex">{d.common.explore}</Link>
          </div>
          <ProductTabs tabs={tabs} />
          <div className="mt-10 text-center sm:hidden"><Link href={lp(locale, "/shop")} className="btn-outline">{d.common.explore}</Link></div>
        </section>
      ),

      rails: show("rails") && rails.map(({ cat, items, total }, i) => (
        <section key={cat.slug} className={`container-lm ${i === 0 ? "pt-20 sm:pt-28" : "pt-14 sm:pt-20"}`} aria-labelledby={`rail-${cat.slug}`}>
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div className="flex items-center gap-4">
              <span className={`flex size-12 shrink-0 items-center justify-center rounded-2xl ${TONES[i % TONES.length]}`}><Icon name={i ? "sparkle" : "grid"} size={22} /></span>
              <div>
                <p className="eyebrow">{fmt(d.catalog.results, { count: total })}</p>
                <h2 id={`rail-${cat.slug}`} className="h2 mt-1">{cat.name}</h2>
              </div>
            </div>
            <Link href={lp(locale, `/shop/${cat.slug}`)} className="btn-outline btn-sm">{d.nav.viewAll}<Icon name="arrowRight" size={15} className="flip-rtl" /></Link>
          </div>
          <ProductRail products={items} label={cat.name} />
        </section>
      )),

      promo: show("promo") && (
        <section className="container-lm pt-16 sm:pt-24">
          <Link href={safeHref(locale, home.promo.href || "/shop")} className="group relative isolate block overflow-hidden rounded-[var(--radius-lg)] bg-[linear-gradient(110deg,#8f4122,#e3a03c_55%,#6b5a3e)] text-white shadow-glow">
            {home.promo.imageUrl && <Image src={home.promo.imageUrl} alt="" fill sizes="100vw" className="object-cover opacity-35 transition-transform duration-700 group-hover:scale-105" />}
            <div className="relative flex flex-col items-start gap-4 px-6 py-12 sm:flex-row sm:items-center sm:justify-between sm:px-12">
              <div>
                <h2 className="h2">{tr(home.promo.title, locale)}</h2>
                {tr(home.promo.body, locale) && <p className="mt-2 max-w-xl text-white/90">{tr(home.promo.body, locale)}</p>}
              </div>
              <span className="btn-solid-light shrink-0">{d.common.explore}<Icon name="arrowRight" size={16} className="flip-rtl" /></span>
            </div>
          </Link>
        </section>
      ),

      trade: show("trade") && <section className="container-lm pt-20 sm:pt-28" aria-label={`${d.trade.forHome} · ${d.trade.forPros}`}>
        <Reveal stagger as="ul" className="grid gap-4 md:grid-cols-2">
          <li>
            <Link href={lp(locale, "/categories")} className="group lift flex h-full flex-col overflow-hidden rounded-[28px] border border-line bg-surface p-7 sm:p-9">
              {home.trade.homeImageUrl && <div className="relative -mx-7 -mt-7 mb-7 aspect-[16/9] overflow-hidden sm:-mx-9 sm:-mt-9"><Image src={home.trade.homeImageUrl} alt="" fill sizes="(min-width:768px) 50vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-105" /></div>}
              <span className="flex size-12 items-center justify-center rounded-2xl bg-tint text-primary-ink"><Icon name="sofa" size={22} /></span>
              <p className="eyebrow mt-6">B2C</p>
              <h2 className="h2 mt-2">{d.trade.forHome}</h2>
              <p className="mt-3 max-w-md leading-relaxed text-muted">{d.trade.forHomeBody}</p>
              <span className="mt-auto inline-flex items-center gap-2 pt-8 font-semibold text-primary-ink">{d.nav.shopAll}<Icon name="arrowRight" size={16} className="flip-rtl transition-transform group-hover:translate-x-1 rtl:group-hover:-translate-x-1" /></span>
            </Link>
          </li>
          <li>
            <Link href={lp(locale, "/trade")} className="group lift bg-night-glow grain relative isolate flex h-full flex-col overflow-hidden rounded-[28px] p-7 text-white sm:p-9">
              {home.trade.prosImageUrl && <div className="relative -mx-7 -mt-7 mb-7 aspect-[16/9] overflow-hidden sm:-mx-9 sm:-mt-9"><Image src={home.trade.prosImageUrl} alt="" fill sizes="(min-width:768px) 50vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-105" /></div>}
              <span className="flex size-12 items-center justify-center rounded-2xl bg-primary text-on-primary"><Icon name="briefcase" size={22} /></span>
              <p className="mt-6 font-mono text-xs uppercase tracking-[0.08em] text-glow">B2B</p>
              <h2 className="h2 mt-2">{d.trade.forPros}</h2>
              <p className="mt-3 max-w-md leading-relaxed text-white/70">{d.trade.forProsBody}</p>
              <span className="mt-auto inline-flex items-center gap-2 pt-8 font-semibold text-glow">{d.trade.formTitle}<Icon name="arrowRight" size={16} className="flip-rtl transition-transform group-hover:translate-x-1 rtl:group-hover:-translate-x-1" /></span>
            </Link>
          </li>
        </Reveal>
      </section>,

      reviews: show("reviews") && reviews.length >= 3 && (
        <section className="pt-20 sm:pt-28" aria-labelledby="reviews-title">
          <Reveal className="container-lm mb-8 max-w-2xl">
            <p className="eyebrow">{d.home.reviewsEyebrow}</p>
            <h2 id="reviews-title" className="h2 mt-2">{d.home.reviewsTitle}</h2>
          </Reveal>
          <div className="marquee flex w-max">
            {[0, 1].map((k) => (
              <ul key={k} className="marquee-track flex shrink-0 gap-4 pe-4 [animation-duration:70s]" aria-hidden={k === 1}>
                {reviews.map((r) => (
                  <li key={r.id} className="spotlight flex w-[300px] shrink-0 flex-col rounded-[24px] border border-line bg-surface p-6 shadow-soft sm:w-[360px]">
                    <p className="flex gap-0.5 text-amber" aria-label={`${r.rating}/5`}>{Array.from({ length: 5 }, (_, i) => <Icon key={i} name="star" size={15} className={i < r.rating ? "fill-current" : "opacity-30"} />)}</p>
                    {r.title && <p className="mt-3 font-semibold">{r.title}</p>}
                    <p className="mt-2 line-clamp-4 text-[0.9375rem] leading-relaxed text-muted">“{r.body}”</p>
                    <div className="mt-auto flex items-center gap-3 pt-5">
                      <span className={`flex size-9 items-center justify-center rounded-full text-sm font-bold ${TONES[r.authorName.length % TONES.length]}`} aria-hidden>{r.authorName.charAt(0).toUpperCase()}</span>
                      <div className="min-w-0 text-sm">
                        <p className="font-semibold">{r.authorName}{r.verified && <span className="ms-1.5 text-xs font-medium text-success">✓ {d.home.verifiedBuyer}</span>}</p>
                        <Link href={lp(locale, `/product/${r.productSlug}`)} tabIndex={k === 1 ? -1 : undefined} className="block truncate text-muted hover:text-primary-ink">{r.productName}</Link>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </section>
      ),

      faq: show("faq") && <section className="container-lm pt-20 sm:pt-28" aria-labelledby="faq-title">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div className="lg:sticky lg:top-40 lg:self-start">
            <p className="eyebrow">{d.home.faqEyebrow}</p>
            <h2 id="faq-title" className="h1 mt-3 text-balance"><AccentLast text={d.home.faqTitle} /></h2>
            <div className="bg-night-glow mt-8 rounded-[26px] p-6 text-white">
              <span className="flex size-11 items-center justify-center rounded-2xl bg-glow text-night"><Icon name="mail" size={20} /></span>
              <p className="mt-4 text-lg font-semibold">{d.home.faqMore}</p>
              <p className="mt-1 text-sm text-white/70">{d.footer.support}</p>
              <Link href={lp(locale, "/contact")} className="btn-solid-light btn-sm mt-5">{d.nav.contact}<Icon name="arrowRight" size={15} className="flip-rtl" /></Link>
            </div>
          </div>
          <div className="space-y-3">
            {(faq.length ? faq : FAQ.map((n) => ({ q: d.home[`faq${n}Q`], a: `${d.home[`faq${n}A`]}${n === 5 ? ` [${d.footer.trackOrder}](${lp(locale, "/track-order")})` : n === 6 ? ` [${d.footer.returns}](${lp(locale, "/pages/returns")})` : ""}` }))).map((x, i) => (
              <details key={i} className="faq group rounded-[22px] border border-tint-deep bg-tint px-5 transition-[background-color,box-shadow] open:bg-surface open:shadow-soft sm:px-6" open={i === 0}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-base font-semibold sm:text-lg [&::-webkit-details-marker]:hidden">
                  {x.q}
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary transition-transform duration-300 group-open:rotate-45"><Icon name="plus" size={15} /></span>
                </summary>
                <Markdown source={x.a} className="-mt-1 pb-5 text-muted" />
              </details>
            ))}
          </div>
        </div>
      </section>,

      social: show("social") && home.social.length > 0 && (
        <section className="container-lm py-16 sm:py-24" aria-labelledby="social-title">
          <div className="mb-6 flex items-end justify-between gap-4">
            <h2 id="social-title" className="h2">{d.home.socialTitle}</h2>
            {social.instagram && <a href={social.instagram} target="_blank" rel="noopener noreferrer" className="btn-outline btn-sm shrink-0"><Icon name="instagram" size={16} />{d.home.socialCta}</a>}
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            {home.social.slice(0, 8).map((s, i) => {
              const href = s.href || social.instagram;
              const img = <Image src={s.imageUrl} alt={tr(s.alt, locale)} fill sizes="(min-width:1400px) 340px, (min-width:640px) 25vw, 50vw" className="object-cover" />;
              return (
                <li key={i} className="frame zoom-on-hover aspect-square rounded-[var(--radius-sm)]">
                  {href ? <a href={href} target="_blank" rel="noopener noreferrer" className="absolute inset-0">{img}<span className="sr-only">Instagram</span></a> : img}
                </li>
              );
            })}
          </ul>
        </section>
      ),

      cta: show("cta") && <section className={`container-lm pb-16 sm:pb-24 ${before("cta") === "social" && home.social.length > 0 ? "" : "pt-20 sm:pt-28"}`} aria-labelledby="cta-title">
        <div className="bg-night-glow grain relative isolate overflow-hidden rounded-[36px] px-6 py-16 text-center text-white sm:px-12 sm:py-24">
          {home.cta.imageUrl && <><Image src={home.cta.imageUrl} alt="" fill sizes="100vw" className="-z-30 object-cover" /><span className="absolute inset-0 -z-20 bg-black/55" aria-hidden /></>}
          <div className="pointer-events-none absolute left-1/2 top-0 -z-10 size-[36rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/25 blur-3xl" aria-hidden />
          <p className="eyebrow text-glow">{d.home.ctaEyebrow}</p>
          <h2 id="cta-title" className="display mx-auto mt-4 max-w-3xl text-balance">{d.home.ctaTitleA} <span className="accent-word">{d.home.ctaTitleB}</span></h2>
          <p className="mx-auto mt-5 max-w-xl text-white/70">{d.home.ctaBody}</p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link href={lp(locale, "/shop")} className="magnetic btn-solid-light transition-transform">{d.nav.shopAll}<Icon name="arrowRight" size={16} className="flip-rtl" /></Link>
            <Link href={lp(locale, "/contact")} className="btn-light"><Icon name="mail" size={16} />{d.home.ctaTalk}</Link>
          </div>
        </div>
      </section>,
  };

  for (const b of added) blocks[b.id] = <HomeBlock block={b} locale={locale} d={d} first={order[0] === b.id} />;

  return (
    <>
      {order.map((k) => <Fragment key={k}>{blocks[k]}</Fragment>)}
      {order.at(-1) !== "cta" && <div className="pb-16 sm:pb-24" aria-hidden />}
    </>
  );
}
