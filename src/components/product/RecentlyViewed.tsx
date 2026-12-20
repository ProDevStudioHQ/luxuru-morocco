"use client";

import { useEffect, useState } from "react";
import { useShop } from "@/components/layout/ShopProvider";
import { recentlyViewedAction } from "@/app/actions/product";
import { live } from "@/lib/live-action";
import { ProductGrid } from "@/components/catalog/ProductCard";
import { RECENT_KEY } from "@/components/catalog/ViewTracker";
import type { ProductCard } from "@/lib/services/catalog";

export function RecentlyViewed({ excludeId }: { excludeId: string }) {
  const { dict, locale } = useShop();
  const [items, setItems] = useState<ProductCard[]>([]);
  useEffect(() => {
    let ids: string[] = [];
    try { ids = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]"); } catch {}
    ids = ids.filter((x) => x !== excludeId).slice(0, 3);
    if (ids.length) live("recentlyViewedAction", recentlyViewedAction)(locale, ids).then(setItems).catch(() => {});
  }, [excludeId, locale]);
  if (!items.length) return null;
  return (
    <section className="container-lm py-20" aria-labelledby="recent-title">
      <h2 id="recent-title" className="h3 mb-10">{dict.product.recentlyViewed}</h2>
      <ProductGrid products={items} />
    </section>
  );
}
