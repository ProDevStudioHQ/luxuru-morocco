"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { productsByIds } from "@/lib/services/catalog";
import { quoteShipping } from "@/lib/services/shipping/engine";
import { isCountry } from "@/lib/countries";
import { rateLimit } from "@/lib/security/rate-limit";
import { ipKey } from "@/lib/security/request";
import { getCurrentUser } from "@/lib/auth/session";
import { getDictionary } from "@/lib/i18n";
import type { FormState } from "./forms";

export type EstimateResult =
  | { status: "ok"; options: { name: string; price: number; minDays: number | null; maxDays: number | null; isDemo: boolean }[]; incoterm: "DAP" | "DDP" }
  | { status: "quote_required" | "no_rates" | "no_zone" | "restricted" | "error" };

const n = (v: unknown) => (v == null ? null : Number(v));

/** Product-page delivery estimate for one variant. Uses the same engine as checkout. */
export async function estimateShippingAction(variantId: string, quantity: number, country: string): Promise<EstimateResult> {
  if (!rateLimit(await ipKey("estimate"), 30, 60_000).ok || !isCountry(country)) return { status: "error" };
  const v = await db.productVariant.findFirst({ where: { id: variantId, isActive: true, product: { status: "PUBLISHED" } }, include: { product: true } });
  if (!v) return { status: "error" };
  const p = v.product;
  const qty = Math.max(1, Math.min(20, Math.floor(quantity)));
  const unit = v.price ?? p.basePrice;
  const q = await quoteShipping({
    country, subtotalBase: unit * qty,
    items: [{ productId: p.id, quantity: qty, valueBase: unit, weightKg: n(v.weightKg) ?? n(p.packageWeightKg) ?? n(p.weightKg), lengthCm: n(p.packageLengthCm), widthCm: n(p.packageWidthCm), heightCm: n(p.packageHeightCm), packagesCount: p.packagesCount, isFragile: p.isFragile, isOversized: p.isOversized }],
  });
  if (q.status === "ok") return { status: "ok", incoterm: q.zone.incoterm, options: q.options.map((o) => ({ name: o.name, price: o.price, minDays: o.minDays, maxDays: o.maxDays, isDemo: o.isDemo })) };
  return { status: q.status };
}

export async function recentlyViewedAction(locale: string, ids: string[]) {
  const l: Locale = isLocale(locale) ? locale : "en";
  return productsByIds(ids.filter((x) => typeof x === "string").slice(0, 8), l);
}

const reviewSchema = z.object({
  productId: z.string().min(1).max(40),
  authorName: z.string().trim().min(2).max(80),
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional(),
  body: z.string().trim().min(10).max(3000),
});

/** Reviews are held for moderation; "verified purchase" only when the signed-in buyer has a paid order for the product. */
export async function submitReviewAction(_: FormState, fd: FormData): Promise<FormState> {
  const locale: Locale = isLocale(String(fd.get("locale"))) ? (String(fd.get("locale")) as Locale) : "en";
  const d = await getDictionary(locale);
  if (String(fd.get("website") ?? "")) return { ok: true, message: d.product.reviewSubmitted };
  if (!rateLimit(await ipKey("review"), 3, 3600_000).ok) return { ok: false, message: d.common.tooManyRequests };
  const parsed = reviewSchema.safeParse({ productId: fd.get("productId"), authorName: fd.get("authorName"), rating: fd.get("rating"), title: fd.get("title") || undefined, body: fd.get("body") });
  if (!parsed.success) return { ok: false, errors: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), d.common.required])) };
  const user = await getCurrentUser();
  const verified = user ? !!(await db.orderItem.findFirst({ where: { productId: parsed.data.productId, order: { userId: user.id, status: { in: ["PAID", "PROCESSING", "SHIPPED", "DELIVERED"] } } } })) : false;
  await db.review.create({ data: { ...parsed.data, userId: user?.id, verifiedPurchase: verified, status: "PENDING" } });
  return { ok: true, message: d.product.reviewSubmitted };
}
