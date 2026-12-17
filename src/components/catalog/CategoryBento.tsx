import Link from "next/link";
import Image from "next/image";
import { Icon } from "@/components/ui/Icon";
import { Reveal } from "@/components/home/Reveal";
import { categoryIcon } from "@/lib/category-icons";
import { fmt, lp, type Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n";
import type { CategoryNode } from "@/lib/services/catalog";

/**
 * Bento grid of top-level categories: two large cards, then rows of four (a short last row is stretched, no holes).
 * `mobile="carousel"` turns it into a horizontal swipe row under 768px (homepage); "grid" keeps 2 columns.
 * Cards without an image get an espresso card with the category's icon.
 */
export function CategoryBento({ categories, counts, locale, d, mobile = "grid", headingLevel = "h3" }: {
  categories: CategoryNode[]; counts: Record<string, number>; locale: Locale; d: Dictionary; mobile?: "carousel" | "grid"; headingLevel?: "h2" | "h3";
}) {
  const n = categories.length;
  // Two large tiles (2×2 each) then rows of four; a short last row is stretched to fill the width.
  const rest = Math.max(0, n - 2) % 4;
  const span = (i: number) => {
    if (i < 2) return "md:col-span-2 md:row-span-2";
    if (rest && i >= n - rest) return rest === 1 ? "md:col-span-4" : rest === 2 ? "md:col-span-2" : i === n - 1 ? "md:col-span-2" : "";
    return "";
  };
  const H = headingLevel;
  const list = mobile === "carousel"
    ? "scrollbar-none -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-4 md:auto-rows-[15rem] md:gap-4 md:overflow-visible md:px-0 md:pb-0 lg:auto-rows-[17rem]"
    : "grid grid-cols-2 auto-rows-[13rem] gap-3 md:grid-cols-4 md:auto-rows-[15rem] md:gap-4 lg:auto-rows-[17rem]";
  return (
    <Reveal as="ul" stagger className={list}>
      {categories.map((c, i) => {
        const count = counts[c.slug] ?? 0;
        const big = i < 2;
        return (
          <li key={c.slug} className={`${mobile === "carousel" ? "h-[22rem] w-[78%] shrink-0 snap-start sm:w-[46%] md:h-auto md:w-auto" : big ? "col-span-2" : ""} ${span(i)}`}>
            <Link href={lp(locale, `/shop/${c.slug}`)} className="group relative isolate flex h-full flex-col justify-end overflow-hidden rounded-[26px] bg-night p-5 text-white ring-1 ring-white/5 transition-shadow duration-500 hover:shadow-[0_0_0_1.5px_var(--color-primary),0_20px_50px_-20px_rgb(233_162_59/0.55)] focus-visible:shadow-[0_0_0_2px_var(--color-primary)] sm:p-6">
              {c.imageUrl ? (
                <Image src={c.imageUrl} alt="" fill sizes={big ? "(min-width:768px) 50vw, 80vw" : "(min-width:768px) 25vw, 80vw"} className="-z-20 object-cover transition-transform duration-700 ease-[var(--ease-luxe)] group-hover:scale-[1.08]" />
              ) : (
                <>
                  <div className="bg-night-glow absolute inset-0 -z-20" aria-hidden />
                  <Icon name={categoryIcon(c.slug)} size={big ? 220 : 140} className="absolute -end-6 -top-4 -z-10 text-white/[0.07] transition-transform duration-700 ease-[var(--ease-luxe)] group-hover:scale-[1.08] group-hover:rotate-[-4deg]" />
                </>
              )}
              <div className="absolute inset-0 -z-10 bg-gradient-to-t from-night/95 via-night/55 to-night/5" aria-hidden />
              <span className="mb-auto flex size-11 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-glow backdrop-blur-md" aria-hidden><Icon name={categoryIcon(c.slug)} size={20} /></span>
              <p className="font-mono text-[0.75rem] text-white/70">{count ? (count === 1 ? d.catalog.resultsOne : fmt(d.catalog.results, { count })) : d.catalog.comingSoonShort}</p>
              <H className={`mt-1 font-serif leading-tight ${big ? "text-3xl sm:text-[2.5rem]" : "text-[1.375rem] sm:text-2xl"}`}>{c.name}</H>
              {big && c.description && <p className="mt-2 line-clamp-2 max-w-md text-[0.9375rem] text-white/70">{c.description}</p>}
              <span className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-glow">
                {d.catalog.exploreCategory}<Icon name="arrowRight" size={15} className="flip-rtl transition-transform duration-300 group-hover:translate-x-1 rtl:group-hover:-translate-x-1" />
              </span>
            </Link>
          </li>
        );
      })}
    </Reveal>
  );
}
