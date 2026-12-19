"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { useShop } from "@/components/layout/ShopProvider";
import { ProductCard } from "@/components/catalog/ProductCard";
import type { ProductCard as Card } from "@/lib/services/catalog";

const PAGE = 8;

/**
 * Horizontally scrolling row of product cards with back / next buttons (RTL-aware).
 * With `categorySlug`, the row keeps loading the category's next products (8 at a time) as the visitor nears the
 * end — by pressing next or by swiping — until every product has been shown.
 */
export function ProductRail({ products, label, categorySlug, total }: { products: Card[]; label: string; categorySlug?: string; total?: number }) {
  const { dict, locale } = useShop();
  const ref = useRef<HTMLUListElement>(null);
  const [items, setItems] = useState(products);
  const [loading, setLoading] = useState(false);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  const nextPage = useRef(Math.floor(products.length / PAGE) + 1);
  const done = useRef(!categorySlug || (total !== undefined && products.length >= total));

  const loadMore = useCallback(async () => {
    if (done.current || loading || !categorySlug) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/catalog/products?category=${encodeURIComponent(categorySlug)}&page=${nextPage.current}&locale=${locale}`);
      const data = res.ok ? ((await res.json()) as { items: Card[]; page: number; pages: number }) : null;
      if (!data || !data.items.length) { done.current = true; return; }
      setItems((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...data.items.filter((p) => !seen.has(p.id))];
      });
      nextPage.current = data.page + 1;
      if (data.page >= data.pages) done.current = true;
    } catch {
      done.current = true;
    } finally {
      setLoading(false);
    }
  }, [categorySlug, loading, locale]);

  // Track scroll position: disable back at the start, fetch more before the end.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => {
      const pos = Math.abs(el.scrollLeft); // negative in RTL
      const max = el.scrollWidth - el.clientWidth;
      setAtStart(pos < 4);
      const nearEnd = pos > max - el.clientWidth * 0.6;
      if (nearEnd) void loadMore();
      setAtEnd(done.current && pos >= max - 4);
    };
    check();
    el.addEventListener("scroll", check, { passive: true });
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => { el.removeEventListener("scroll", check); ro.disconnect(); };
  }, [items.length, loadMore]);

  const step = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    const rtl = getComputedStyle(el).direction === "rtl";
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * (rtl ? -1 : 1) * el.clientWidth * 0.85, behavior: reduce ? "auto" : "smooth" });
  };
  const btn = "flex size-11 items-center justify-center rounded-full shadow-soft transition-colors disabled:cursor-not-allowed disabled:opacity-35";
  return (
    <div className="relative">
      <ul ref={ref} aria-label={label} aria-busy={loading} className="scrollbar-none -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-4 pt-1 sm:mx-0 sm:gap-5 sm:scroll-px-0 sm:px-0">
        {items.map((p) => (
          <li key={p.id} className="w-[72%] shrink-0 snap-start sm:w-[42%] md:w-[31%] lg:w-[23.5%]"><ProductCard product={p} sizes="(min-width:1024px) 24vw, (min-width:640px) 42vw, 72vw" /></li>
        ))}
        {loading && Array.from({ length: 2 }, (_, i) => (
          <li key={`sk-${i}`} className="w-[72%] shrink-0 sm:w-[42%] md:w-[31%] lg:w-[23.5%]" aria-hidden>
            <div className="skeleton aspect-[var(--card-ratio)] rounded-[24px]" />
          </li>
        ))}
      </ul>
      {!(atStart && atEnd) && (
        <div className="mt-2 flex items-center justify-end gap-3">
          {total !== undefined && <p className="me-auto font-mono text-xs text-muted" aria-live="polite">{items.length} / {total}</p>}
          <button type="button" onClick={() => step(-1)} disabled={atStart} aria-label={dict.home.railPrev} className={`${btn} border border-tint-deep bg-surface text-primary-ink hover:enabled:bg-primary hover:enabled:text-on-primary`}><Icon name="chevronLeft" size={18} className="flip-rtl" /></button>
          <button type="button" onClick={() => step(1)} disabled={atEnd} aria-label={dict.home.railNext} className={`${btn} bg-primary text-on-primary hover:enabled:bg-primary-deep`}><Icon name="chevronRight" size={18} className="flip-rtl" /></button>
        </div>
      )}
    </div>
  );
}
