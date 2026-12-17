import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { randomToken } from "@/lib/security/tokens";
import { getCurrentUser } from "@/lib/auth/session";

export const WISHLIST_COOKIE = "lm_wishlist";

export async function getWishlist(create = false) {
  const user = await getCurrentUser();
  if (user) {
    const w = await db.wishlist.findUnique({ where: { userId: user.id }, include: { items: true } });
    if (w || !create) return w;
    return db.wishlist.create({ data: { userId: user.id }, include: { items: true } });
  }
  const jar = await cookies();
  const token = jar.get(WISHLIST_COOKIE)?.value;
  if (token) {
    const w = await db.wishlist.findUnique({ where: { token }, include: { items: true } });
    if (w || !create) return w;
  }
  if (!create) return null;
  const t = randomToken(24);
  jar.set(WISHLIST_COOKIE, t, { httpOnly: true, secure: env.isProd, sameSite: "lax", path: "/", maxAge: 180 * 86400 });
  return db.wishlist.create({ data: { token: t }, include: { items: true } });
}

export async function wishlistProductIds(): Promise<string[]> {
  try {
    const w = await getWishlist(false);
    return w?.items.map((i) => i.productId) ?? [];
  } catch {
    return [];
  }
}

export async function toggleWishlist(productId: string): Promise<boolean> {
  const w = (await getWishlist(true))!;
  const existing = w.items.find((i) => i.productId === productId);
  if (existing) {
    await db.wishlistItem.delete({ where: { id: existing.id } });
    return false;
  }
  const product = await db.product.findFirst({ where: { id: productId, status: "PUBLISHED" } });
  if (!product) return false;
  await db.wishlistItem.create({ data: { wishlistId: w.id, productId } });
  return true;
}

/** Merge a guest wishlist into the user's after sign-in. */
export async function mergeWishlistOnLogin(userId: string) {
  const jar = await cookies();
  const token = jar.get(WISHLIST_COOKIE)?.value;
  if (!token) return;
  const guest = await db.wishlist.findUnique({ where: { token }, include: { items: true } });
  if (!guest) return;
  const mine = (await db.wishlist.findUnique({ where: { userId } })) ?? (await db.wishlist.create({ data: { userId } }));
  for (const it of guest.items) await db.wishlistItem.upsert({ where: { wishlistId_productId: { wishlistId: mine.id, productId: it.productId } }, create: { wishlistId: mine.id, productId: it.productId }, update: {} });
  await db.wishlist.delete({ where: { id: guest.id } });
  jar.delete(WISHLIST_COOKIE);
}
