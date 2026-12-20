"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { useShop } from "@/components/layout/ShopProvider";
import { lp, fmt } from "@/lib/i18n/config";
import type { ProductCard } from "@/lib/services/catalog";

export type StoryStep = { imageUrl: string; line: string; product: ProductCard | null };

/**
 * Scrollytelling: on desktop the picture stays pinned and cross-fades as each step scrolls past;
 * on phones every step simply shows its own picture. Steps come from the admin's lifestyle gallery.
 */
export function ShowroomStory({ steps }: { steps: StoryStep[] }) {
  const { dict, locale, price, add } = useShop();
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLLIElement | null)[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.i));
    }, { rootMargin: "-45% 0px -45% 0px" });
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, [steps.length]);

  const n = (i: number) => String(i + 1).padStart(2, "0");
  return (
    <div className="grid gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
      <div className="hidden lg:block">
        <div className="sticky top-28 h-[min(72svh,680px)] overflow-hidden rounded-[30px] bg-night-2">
          {steps.map((s, i) => (
            <Image key={i} src={s.imageUrl} alt="" fill sizes="55vw" className={`object-cover transition-[opacity,transform] duration-[1200ms] ease-[var(--ease-luxe)] ${i === active ? "scale-100 opacity-100" : "scale-[1.04] opacity-0"}`} />
          ))}
          <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-night/80 to-transparent" aria-hidden />
          <p className="absolute bottom-5 start-6 font-mono text-xs text-white/80" aria-live="polite">{fmt(dict.home.showroomStep, { n: active + 1, total: steps.length })}</p>
          <div className="absolute bottom-6 end-6 flex gap-1.5" aria-hidden>
            {steps.map((_, i) => <span key={i} className={`h-1 rounded-full transition-all duration-500 ${i === active ? "w-8 bg-glow" : "w-3 bg-white/35"}`} />)}
          </div>
        </div>
      </div>
      <ol>
        {steps.map((s, i) => {
          const p = s.product;
          return (
            <li key={i} ref={(el) => { refs.current[i] = el; }} data-i={i} className={`flex flex-col justify-center py-8 transition-opacity duration-500 lg:min-h-[72svh] lg:py-0 ${i === active ? "lg:opacity-100" : "lg:opacity-35"}`}>
              <div className="frame relative mb-6 aspect-[4/3] rounded-[24px] lg:hidden"><Image src={s.imageUrl} alt="" fill sizes="100vw" className="object-cover" /></div>
              <p className="font-serif text-[4.5rem] italic leading-none text-glow sm:text-[6rem]">{n(i)}</p>
              <p className="mt-4 max-w-md font-serif text-2xl leading-snug text-white sm:text-[2rem]">{s.line}</p>
              {p && (
                <div className="mt-6 border-t border-white/12 pt-5">
                  <p className="font-mono text-[0.8125rem] text-white/70">
                    <Link href={lp(locale, `/product/${p.slug}`)} className="text-white underline-offset-4 hover:underline">{p.name}</Link>
                    {p.material && <span>{` · ${p.material}`}</span>}
                    {!p.isQuoteOnly && <span>{` · ${price(p.price)}`}</span>}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {p.quickAddVariantId ? (
                      <button type="button" disabled={busy === p.id} className="btn-primary btn-sm" onClick={async () => { setBusy(p.id); await add(p.quickAddVariantId!, 1); setBusy(null); }}>
                        <Icon name="bag" size={15} />{dict.product.addToBag}
                      </button>
                    ) : null}
                    <Link href={lp(locale, `/product/${p.slug}`)} className="btn-light btn-sm">{dict.catalog.viewPiece}<Icon name="arrowRight" size={14} className="flip-rtl" /></Link>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
