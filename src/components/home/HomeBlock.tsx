import { clampRatio, middleRatio } from "@/lib/photo-size";
import { photoRatio } from "@/lib/services/photo-shape";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { lp, type Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n";
import { homeShelves, listProducts, productsBySlugs, productsOnSale, type ProductCard } from "@/lib/services/catalog";
import { tr, type HomeBlock as Block } from "@/lib/services/settings";
import { videoEmbed } from "@/lib/video";
import { ProductGrid } from "@/components/catalog/ProductCard";
import { Icon } from "@/components/ui/Icon";
import { Markdown } from "@/components/ui/Markdown";
import { Countdown } from "./Countdown";
import { Reveal } from "./Reveal";

const TONE = {
  gold: "bg-[linear-gradient(110deg,#7c3a1e,#9a4f22_60%,#6b4a2a)] text-white",
  dark: "bg-night-glow text-white",
  light: "border border-line bg-surface",
} as const;

async function products(b: Block, locale: Locale): Promise<ProductCard[]> {
  const take = b.count === 8 ? 8 : 4;
  try {
    if (b.source === "chosen") return (await productsBySlugs(b.productSlugs, locale)).slice(0, take);
    if (b.source === "sale") return await productsOnSale(locale, take);
    // Only real sales count as "best sellers": with none yet, the part stays hidden.
    if (b.source === "best") return (await homeShelves(locale)).bestSellers.slice(0, take);
    return (await listProducts({ categorySlug: b.source === "category" ? b.category : undefined, sort: b.source === "new" ? "newest" : "featured", pageSize: take }, locale)).items;
  } catch {
    return [];
  }
}

/** A part added in the dashboard (Home page → Order and parts). Returns nothing when it has no content to show. */
export async function HomeBlock({ block: b, locale, d, first }: { block: Block; locale: Locale; d: Dictionary; first: boolean }) {
  const title = tr(b.title, locale), body = tr(b.body, locale);
  const href = b.href.startsWith("/") ? lp(locale, b.href) : b.href;
  const external = /^https:/.test(b.href);
  const label = tr(b.button, locale) || d.common.explore;
  const onDark = b.tone !== "light";
  const top = first ? "pt-3 sm:pt-5" : "pt-16 sm:pt-24";
  const Go = ({ className, children }: { className: string; children: ReactNode }) => external
    ? <a href={href} target="_blank" rel="noopener noreferrer" className={className}>{children}</a>
    : <Link href={href} className={className}>{children}</Link>;
  const button = (className: string) => href ? <Go className={className}>{label}<Icon name="arrowRight" size={16} className="flip-rtl" /></Go> : null;
  const heading = title && <h2 className="h2 text-balance">{title}</h2>;

  if (b.type === "announcement") {
    if (!title) return null;
    return (
      <section className={`container-lm ${first ? "pt-3 sm:pt-5" : "pt-8 sm:pt-12"}`}>
        <div className={`flex flex-col items-center justify-center gap-3 rounded-[22px] px-6 py-4 text-center sm:flex-row sm:gap-6 ${TONE[b.tone]}`}>
          <p className="font-semibold">{title}{body && <span className={`block text-sm font-normal sm:ms-2 sm:inline ${onDark ? "text-white/80" : "text-muted"}`}>{body}</span>}</p>
          {button(`${onDark ? "btn-solid-light" : "btn-primary"} btn-sm shrink-0`)}
        </div>
      </section>
    );
  }

  if (b.type === "banner") {
    if (!b.imageUrl) return null;
    const text = (title || body || href) && (
      <>
        {heading}
        {body && <p className={`mt-3 max-w-xl leading-relaxed ${b.layout === "over" ? "text-white/85" : "text-muted"}`}>{body}</p>}
        {href && <div className="mt-6">{button(b.layout === "over" ? "btn-solid-light" : "btn-primary")}</div>}
      </>
    );
    if (b.layout === "over") return (
      <section className={`container-lm ${top}`}>
        <div className="relative isolate flex min-h-[22rem] items-end overflow-hidden rounded-[28px] bg-night text-white sm:min-h-[30rem]">
          <Image src={b.imageUrl} alt={text ? "" : title} fill sizes="(min-width:1400px) 1360px, 100vw" quality={90} priority={first} className="-z-10 object-cover" />
          {text && <div className="w-full bg-gradient-to-t from-black/80 via-black/50 to-transparent px-6 pb-8 pt-28 sm:px-12 sm:pb-12">{text}</div>}
        </div>
      </section>
    );
    // The whole photo, uncropped, with the text under it.
    return (
      <section className={`container-lm ${top}`}>
        <Image src={b.imageUrl} alt={title} width={2400} height={1200} sizes="(min-width:1400px) 1360px, 100vw" quality={90} priority={first} className="h-auto w-full rounded-[28px]" />
        {text && <div className="mx-auto mt-7 flex max-w-3xl flex-col items-center text-center">{text}</div>}
      </section>
    );
  }

  if (b.type === "photoText") {
    if (!b.imageUrl || (!title && !body)) return null;
    const ratio = clampRatio((await photoRatio(b.imageUrl)) ?? 4 / 3);
    return (
      <section className={`container-lm ${top}`}>
        <Reveal className="grid items-center gap-8 lg:grid-cols-2 lg:gap-16">
          <div className={`frame relative rounded-[28px] ${b.layout === "end" ? "lg:order-2" : ""}`} style={{ aspectRatio: ratio }}><Image src={b.imageUrl} alt={title} fill sizes="(min-width:1024px) 50vw, 100vw" className="object-cover" /></div>
          <div>
            {heading}
            {body && <Markdown source={body} className="mt-4" />}
            {href && <div className="mt-7">{button("btn-primary")}</div>}
          </div>
        </Reveal>
      </section>
    );
  }

  if (b.type === "listings") {
    const items = await products(b, locale);
    if (!items.length) return null;
    const all = b.href ? href : lp(locale, b.source === "category" && b.category ? `/shop/${b.category}` : "/shop");
    return (
      <section className={`container-lm ${top}`}>
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>{heading}{body && <p className="mt-2 max-w-2xl text-muted">{body}</p>}</div>
          <Link href={all} className="btn-outline btn-sm">{tr(b.button, locale) || d.nav.viewAll}<Icon name="arrowRight" size={15} className="flip-rtl" /></Link>
        </div>
        <ProductGrid products={items} cols="lg:grid-cols-4" />
      </section>
    );
  }

  if (b.type === "offer") {
    if (!title || !b.until) return null;
    const ratio = b.imageUrl ? clampRatio((await photoRatio(b.imageUrl)) ?? 4 / 3) : undefined;
    return (
      <Countdown until={b.until} className={`container-lm ${top}`} labels={[d.home.days, d.home.hours, d.home.minutes, d.home.seconds]} panel={`grid items-center gap-8 overflow-hidden rounded-[28px] p-7 sm:p-12 ${b.imageUrl ? "lg:grid-cols-2" : "text-center"} ${TONE[b.tone]}`}
        image={b.imageUrl && <div className="relative overflow-hidden rounded-[22px]" style={{ aspectRatio: ratio }}><Image src={b.imageUrl} alt="" fill sizes="(min-width:1024px) 45vw, 100vw" className="object-cover" /></div>}
        after={<>
          {b.code && <p className="mt-6">{d.home.useCode} <strong className="ms-1 inline-block select-all rounded-lg border border-dashed border-current px-3 py-1 font-mono">{b.code}</strong></p>}
          {href && <div className="mt-7">{button(onDark ? "btn-solid-light" : "btn-primary")}</div>}
        </>}>
        {heading}
        {body && <p className={`mt-3 leading-relaxed ${onDark ? "text-white/80" : "text-muted"}`}>{body}</p>}
      </Countdown>
    );
  }

  if (b.type === "video") {
    if (!b.videoUrl) return null;
    const v = videoEmbed(b.videoUrl);
    return (
      <section className={`container-lm ${top}`}>
        {(title || body) && <div className="mb-7 max-w-2xl">{heading}{body && <p className="mt-2 text-muted">{body}</p>}</div>}
        <div className="relative aspect-video overflow-hidden rounded-[28px] bg-night">
          {v.type === "iframe"
            ? <iframe src={v.src} title={title || "Video"} className="absolute inset-0 size-full" allow="fullscreen; picture-in-picture" allowFullScreen loading="lazy" />
            : <video src={v.src} className="absolute inset-0 size-full object-contain" controls playsInline preload="metadata" poster={b.imageUrl || undefined} aria-label={title || "Video"} />}
        </div>
        {href && <div className="mt-6">{button("btn-primary")}</div>}
      </section>
    );
  }

  if (b.type === "photos") {
    if (!b.images.length) return null;
    // One shape for all, so the rows stay straight: the usual shape of these photos.
    const ratio = clampRatio(middleRatio(await Promise.all(b.images.map(photoRatio))) ?? 4 / 3);
    return (
      <section className={`container-lm ${top}`}>
        {(title || body) && <div className="mb-7 max-w-2xl">{heading}{body && <p className="mt-2 text-muted">{body}</p>}</div>}
        <ul className={`grid grid-cols-2 gap-3 sm:gap-4 ${b.images.length === 2 ? "" : b.images.length === 4 || b.images.length > 6 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
          {b.images.map((src, i) => <li key={src} className="frame relative rounded-[20px]" style={{ aspectRatio: ratio }}><Image src={src} alt={title ? `${title} ${i + 1}` : ""} fill sizes="(min-width:1024px) 33vw, 50vw" className="object-cover" /></li>)}
        </ul>
        {href && <div className="mt-6">{button("btn-primary")}</div>}
      </section>
    );
  }

  if (b.type === "text") {
    if (!title && !body) return null;
    return (
      <section className={`container-lm ${top}`}>
        <div className={`rounded-[28px] px-6 py-12 text-center sm:px-12 ${TONE[b.tone]}`}>
          {heading}
          {body && <Markdown source={body} className={`mx-auto mt-4 max-w-2xl ${onDark ? "!text-white/85" : ""}`} />}
          {href && <div className="mt-7">{button(onDark ? "btn-solid-light" : "btn-primary")}</div>}
        </div>
      </section>
    );
  }
  return null;
}
