"use client";

import { useEffect } from "react";
import { track } from "@/lib/analytics-client";

export const RECENT_KEY = "lm_recent";

export function CollectionViewTracker({ slug }: { slug: string }) {
  useEffect(() => track("collection_view", { meta: { slug } }), [slug]);
  return null;
}

export function SearchTracker({ q, results }: { q: string; results: number }) {
  useEffect(() => { if (q) track("search", { meta: { q: q.slice(0, 80), results } }); }, [q, results]);
  return null;
}

/** Tracks a product view and remembers it for "Recently viewed" (stored only in this browser). */
export function ProductViewTracker({ productId }: { productId: string }) {
  useEffect(() => {
    track("product_view", { productId });
    try {
      const list: string[] = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
      localStorage.setItem(RECENT_KEY, JSON.stringify([productId, ...list.filter((x) => x !== productId)].slice(0, 12)));
    } catch {}
  }, [productId]);
  return null;
}
