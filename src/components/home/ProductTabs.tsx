"use client";

import { useId, useState } from "react";
import type { ProductCard as Card } from "@/lib/services/catalog";
import { ProductGrid } from "@/components/catalog/ProductCard";

export function ProductTabs({ tabs }: { tabs: { key: string; label: string; products: Card[] }[] }) {
  const [active, setActive] = useState(tabs[0]?.key);
  const id = useId();
  if (!tabs.length) return null;
  const current = tabs.find((t) => t.key === active) ?? tabs[0];
  const onKey = (e: React.KeyboardEvent, i: number) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const rtl = document.dir === "rtl";
    const delta = (e.key === "ArrowRight") !== rtl ? 1 : -1;
    const next = tabs[(i + delta + tabs.length) % tabs.length];
    setActive(next.key);
    document.getElementById(`${id}-tab-${next.key}`)?.focus();
  };
  return (
    <div>
      {tabs.length > 1 && (
        <div role="tablist" aria-orientation="horizontal" className="scrollbar-none -mx-4 mb-8 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          {tabs.map((t, i) => (
            <button key={t.key} id={`${id}-tab-${t.key}`} role="tab" type="button" aria-selected={t.key === current.key} aria-controls={`${id}-panel`} tabIndex={t.key === current.key ? 0 : -1}
              onKeyDown={(e) => onKey(e, i)} onClick={() => setActive(t.key)}
              className={`h-10 shrink-0 rounded-full border px-4 text-sm font-medium transition-colors ${t.key === current.key ? "border-primary bg-primary text-on-primary" : "border-tint-deep bg-tint text-ink/80 hover:border-primary hover:text-primary-ink"}`}>
              {t.label}
            </button>
          ))}
        </div>
      )}
      <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${current.key}`}>
        <ProductGrid products={current.products.slice(0, 8)} cols="lg:grid-cols-3 xl:grid-cols-4 askew" />
      </div>
    </div>
  );
}
