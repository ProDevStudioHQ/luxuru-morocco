import { cookies } from "next/headers";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { randomToken } from "@/lib/security/tokens";
import { pickT } from "./catalog";
import type { Locale } from "@/lib/i18n/config";

export const CART_COOKIE = "lm_cart";
export const MAX_QTY_PER_LINE = 20;

const cartInclude = {
  items: {
    orderBy: { createdAt: "asc" },
    include: {
      variant: {
        include: {
          product: { include: { translations: true, images: { orderBy: { sortOrder: "asc" }, take: 1 } } },
        },
      },
    },
  },
} satisfies Prisma.CartInclude;
export type CartWithItems = Prisma.CartGetPayload<{ include: typeof cartInclude }>;

async function readToken() {
  return (await cookies()).get(CART_COOKIE)?.value;
}

export async function getCart(): Promise<CartWithItems | null> {
  const token = await readToken();
  if (!token) return null;
  try {
    return await db.cart.findUnique({ where: { token }, include: cartInclude });
  } catch {
    return null;
  }
}

export async function getOrCreateCart(userId?: string | null): Promise<CartWithItems> {
  const existing = await getCart();
  if (existing && !existing.convertedOrderId) return existing;
  const token = randomToken(24);
  const cart = await db.cart.create({ data: { token, userId: userId ?? null }, include: cartInclude });
  (await cookies()).set(CART_COOKIE, token, { httpOnly: true, secure: env.isProd, sameSite: "lax", path: "/", maxAge: 60 * 86400 });
  return cart;
}

export type CartError = "not_found" | "quote_only" | "out_of_stock" | "invalid_qty";

/** Purchasable quantity for a variant given current stock and backorder policy. */
export function maxPurchasable(stock: number, allowBackorder: boolean) {
  return allowBackorder ? MAX_QTY_PER_LINE : Math.max(0, Math.min(stock, MAX_QTY_PER_LINE));
}

export async function addToCart(variantId: string, quantity: number, userId?: string | null): Promise<{ ok: true; cart: CartWithItems } | { ok: false; error: CartError }> {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QTY_PER_LINE) return { ok: false, error: "invalid_qty" };
  const variant = await db.productVariant.findFirst({ where: { id: variantId, isActive: true, product: { status: "PUBLISHED" } }, include: { product: true } });
  if (!variant) return { ok: false, error: "not_found" };
  if (variant.product.isQuoteOnly) return { ok: false, error: "quote_only" };
  if (variant.product.isDemo && !env.demoPurchasable) return { ok: false, error: "not_found" };
  const cart = await getOrCreateCart(userId);
  const current = cart.items.find((i) => i.variantId === variantId)?.quantity ?? 0;
  const max = maxPurchasable(variant.stock, variant.allowBackorder);
  const next = Math.min(current + quantity, max);
  if (next <= current) return { ok: false, error: "out_of_stock" };
  await db.cartItem.upsert({
    where: { cartId_variantId: { cartId: cart.id, variantId } },
    create: { cartId: cart.id, variantId, quantity: next },
    update: { quantity: next },
  });
  await db.cart.update({ where: { id: cart.id }, data: { updatedAt: new Date(), recoveryEmailedAt: null } });
  return { ok: true, cart: (await getCart())! };
}

export async function setQuantity(itemId: string, quantity: number) {
  const cart = await getCart();
  if (!cart) return;
  const item = cart.items.find((i) => i.id === itemId);
  if (!item) return;
  if (quantity <= 0) {
    await db.cartItem.delete({ where: { id: itemId } });
  } else {
    const max = maxPurchasable(item.variant.stock, item.variant.allowBackorder);
    await db.cartItem.update({ where: { id: itemId }, data: { quantity: Math.max(1, Math.min(quantity, max)) } });
  }
  await db.cart.update({ where: { id: cart.id }, data: { updatedAt: new Date() } });
}

export async function setCoupon(code: string | null) {
  const cart = await getCart();
  if (cart) await db.cart.update({ where: { id: cart.id }, data: { couponCode: code } });
}

/** On sign-in: adopt the anonymous cart, merging with any cart the user already has. */
export async function mergeCartOnLogin(userId: string) {
  const guest = await getCart();
  const userCart = await db.cart.findFirst({ where: { userId, convertedOrderId: null, ...(guest ? { id: { not: guest.id } } : {}) }, orderBy: { updatedAt: "desc" }, include: { items: true } });
  const jar = await cookies();
  if (guest && !guest.convertedOrderId) {
    if (userCart) {
      for (const it of userCart.items) {
        const g = guest.items.find((x) => x.variantId === it.variantId);
        await db.cartItem.upsert({
          where: { cartId_variantId: { cartId: guest.id, variantId: it.variantId } },
          create: { cartId: guest.id, variantId: it.variantId, quantity: it.quantity },
          update: { quantity: Math.min(MAX_QTY_PER_LINE, Math.max(it.quantity, g?.quantity ?? 0)) },
        });
      }
      await db.cart.delete({ where: { id: userCart.id } });
    }
    await db.cart.update({ where: { id: guest.id }, data: { userId } });
  } else if (userCart) {
    jar.set(CART_COOKIE, userCart.token, { httpOnly: true, secure: env.isProd, sameSite: "lax", path: "/", maxAge: 60 * 86400 });
  }
}

// ───────────── Line view model ─────────────

export type CartLine = {
  id: string; variantId: string; productId: string; slug: string; sku: string; name: string; variantTitle: string | null;
  options: Record<string, string>; imageUrl: string | null; imageAlt: string;
  unitPrice: number; quantity: number; lineTotal: number; maxQuantity: number; available: boolean;
  ship: { weightKg: number | null; lengthCm: number | null; widthCm: number | null; heightCm: number | null; packagesCount: number; isFragile: boolean; isOversized: boolean };
  hsCode: string | null; countryOfOrigin: string;
};

const n = (d: Prisma.Decimal | null | undefined) => (d == null ? null : Number(d));

/** Prices are always read from the database here — the client never supplies a price. */
export function cartLines(cart: CartWithItems | null, locale: Locale): CartLine[] {
  if (!cart) return [];
  return cart.items.map((i) => {
    const v = i.variant, p = v.product;
    const t = pickT(p.translations, locale);
    const unit = v.price ?? p.basePrice;
    const max = maxPurchasable(v.stock, v.allowBackorder);
    const available = v.isActive && p.status === "PUBLISHED" && !p.isQuoteOnly && (!p.isDemo || env.demoPurchasable) && max >= i.quantity;
    return {
      id: i.id, variantId: v.id, productId: p.id, slug: p.slug, sku: v.sku, name: t?.name ?? p.slug,
      variantTitle: v.isDefault ? null : v.title, options: (v.options ?? {}) as Record<string, string>,
      imageUrl: p.images[0]?.url ?? null, imageAlt: p.images[0]?.alt || t?.name || p.slug,
      unitPrice: unit, quantity: i.quantity, lineTotal: unit * i.quantity, maxQuantity: max, available,
      ship: {
        weightKg: n(v.weightKg) ?? n(p.packageWeightKg) ?? n(p.weightKg),
        lengthCm: n(p.packageLengthCm), widthCm: n(p.packageWidthCm), heightCm: n(p.packageHeightCm),
        packagesCount: p.packagesCount, isFragile: p.isFragile, isOversized: p.isOversized,
      },
      hsCode: p.hsCode, countryOfOrigin: p.countryOfOrigin,
    };
  });
}
