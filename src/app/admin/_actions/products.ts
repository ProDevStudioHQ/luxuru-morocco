"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ImageKind, ProductStatus, ProductType, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/session";
import { storeImage, deleteStoredImage } from "@/lib/services/storage";
import { AdminInputError, audit, bool, dec, int, money, optStr, run, slug, str } from "@/lib/admin/form";

const LOCALES = ["en", "fr", "ar"] as const;
const TEXT_FIELDS = ["name", "shortDescription", "description", "story", "craftsmanship", "materials", "careInstructions", "manufacturingDetails", "seoTitle", "seoDescription"] as const;
const revalidateStore = () => revalidatePath("/", "layout");

function productData(fd: FormData) {
  const type = str(fd, "type") as ProductType;
  if (!["TABLE", "ART", "OTHER"].includes(type)) throw new AdminInputError("type: invalid");
  const status = str(fd, "status") as ProductStatus;
  if (!["DRAFT", "PUBLISHED", "ARCHIVED"].includes(status)) throw new AdminInputError("status: invalid");
  const basePrice = money(fd, "basePrice");
  if (basePrice === null) throw new AdminInputError("Price: required");
  const limited = bool(fd, "isLimitedEdition");
  const editionSize = int(fd, "editionSize", { min: 1 });
  if (limited && !editionSize) throw new AdminInputError("Limited edition requires a real edition size.");
  const hs = optStr(fd, "hsCode", 14);
  if (hs && !/^\d{4,10}$/.test(hs.replace(/\./g, ""))) throw new AdminInputError("HS code: 4–10 digits");
  const origin = str(fd, "countryOfOrigin", 2).toUpperCase() || "MA";
  if (!/^[A-Z]{2}$/.test(origin)) throw new AdminInputError("Country of origin: ISO code (e.g. MA)");
  let quoteOptions: Prisma.InputJsonValue = [];
  const qo = str(fd, "quoteOptions", 5000);
  if (qo) {
    // One option per line: "Diameter: 80 cm | 100 cm | 120 cm"
    quoteOptions = qo.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
      const [name, rest = ""] = l.split(":");
      return { name: name.trim().slice(0, 60), choices: rest.split("|").map((c) => c.trim()).filter(Boolean).slice(0, 30) };
    });
  }
  return {
    slug: slug(fd, "slug", ["t.en.name", "t.fr.name"].find((k) => str(fd, k)) ?? "t.ar.name"), type, status,
    categoryId: optStr(fd, "categoryId", 40),
    basePrice, compareAtPrice: money(fd, "compareAtPrice"),
    isHandmade: bool(fd, "isHandmade"), isQuoteOnly: bool(fd, "isQuoteOnly"), quoteOptions,
    isFeatured: bool(fd, "isFeatured"), isExclusive: bool(fd, "isExclusive"), isLimitedEdition: limited, editionSize: limited ? editionSize : null,
    isDemo: bool(fd, "isDemo"),
    material: optStr(fd, "material", 80), color: optStr(fd, "color", 80), style: optStr(fd, "style", 80), orientation: optStr(fd, "orientation", 20),
    widthCm: dec(fd, "widthCm"), depthCm: dec(fd, "depthCm"), heightCm: dec(fd, "heightCm"), diameterCm: dec(fd, "diameterCm"), weightKg: dec(fd, "weightKg"),
    packageLengthCm: dec(fd, "packageLengthCm"), packageWidthCm: dec(fd, "packageWidthCm"), packageHeightCm: dec(fd, "packageHeightCm"), packageWeightKg: dec(fd, "packageWeightKg"),
    packagesCount: int(fd, "packagesCount", { min: 1, max: 20 }) ?? 1,
    isFragile: bool(fd, "isFragile"), isOversized: bool(fd, "isOversized"), packagingNotes: optStr(fd, "packagingNotes", 1000),
    hsCode: hs ? hs.replace(/\./g, "") : null, countryOfOrigin: origin, customsDescription: optStr(fd, "customsDescription", 300),
    sortOrder: int(fd, "sortOrder") ?? 0,
  };
}

type TR = { locale: string; name: string } & Partial<Record<(typeof TEXT_FIELDS)[number], string | null>>;
function translations(fd: FormData): TR[] {
  const out: TR[] = [];
  for (const locale of LOCALES) {
    const t: Record<string, string | null> = {};
    for (const f of TEXT_FIELDS) t[f] = optStr(fd, `t.${locale}.${f}`, f === "description" || f === "story" || f === "craftsmanship" ? 10000 : 2000);
    if (t.name) out.push({ ...t, locale, name: t.name });
  }
  return out;
}

export async function saveProduct(fd: FormData) {
  const user = await requireStaff();
  const id = str(fd, "id", 40);
  await run(`/admin/products/${id}`, async () => {
    const data = productData(fd);
    const tr = translations(fd);
    if (!tr.length) throw new AdminInputError("Write the product name in at least one language.");
    const collectionIds = fd.getAll("collections").map(String).filter(Boolean);
    await db.$transaction(async (tx) => {
      const existing = await tx.product.findUniqueOrThrow({ where: { id }, select: { publishedAt: true } });
      const publishedAt = data.status === "PUBLISHED" ? existing.publishedAt ?? new Date() : existing.publishedAt;
      await tx.product.update({ where: { id }, data: { ...data, publishedAt } });
      for (const t of tr) {
        const { locale, ...rest } = t;
        await tx.productTranslation.upsert({ where: { productId_locale: { productId: id, locale } }, create: { productId: id, locale, ...rest }, update: rest });
      }
      await tx.productTranslation.deleteMany({ where: { productId: id, locale: { notIn: tr.map((t) => t.locale) } } });
      await tx.productCollection.deleteMany({ where: { productId: id, collectionId: { notIn: collectionIds } } });
      for (const cId of collectionIds) await tx.productCollection.upsert({ where: { productId_collectionId: { productId: id, collectionId: cId } }, create: { productId: id, collectionId: cId }, update: {} });
    });
    await audit(user.id, "update", "Product", id, { slug: data.slug, status: data.status });
    revalidateStore();
  });
}

export async function createProduct(fd: FormData) {
  const user = await requireStaff();
  await run("/admin/products/new", async () => {
    const data = productData(fd);
    const tr = translations(fd);
    if (!tr.length) throw new AdminInputError("Write the product name in at least one language.");
    const sku = (str(fd, "sku", 60) || `LM-${data.slug}`).toUpperCase();
    const p = await db.product.create({
      data: { ...data, publishedAt: data.status === "PUBLISHED" ? new Date() : null,
        translations: { create: tr },
        variants: { create: { sku, isDefault: true, stock: int(fd, "stock", { min: 0 }) ?? 0 } },
        collections: { create: fd.getAll("collections").map(String).filter(Boolean).map((collectionId) => ({ collectionId })) } },
    });
    await audit(user.id, "create", "Product", p.id, { slug: p.slug });
    revalidateStore();
    redirect(`/admin/products/${p.id}?ok=Product created. Add images and variants below.`);
  });
}

export async function deleteProduct(fd: FormData) {
  const user = await requireStaff(true);
  const id = str(fd, "id", 40);
  await run(`/admin/products/${id}`, async () => {
    const sold = await db.orderItem.count({ where: { productId: id } });
    if (sold > 0) {
      // Keep order history intact: archive instead of deleting.
      await db.product.update({ where: { id }, data: { status: "ARCHIVED" } });
      await audit(user.id, "archive", "Product", id);
      revalidateStore();
      return "This product has orders, so it was archived instead of deleted.";
    }
    const imgs = await db.productImage.findMany({ where: { productId: id } });
    const vids = await db.productVideo.findMany({ where: { productId: id, storageKey: { not: null } } });
    await db.product.delete({ where: { id } });
    for (const i of [...imgs, ...vids]) await deleteStoredImage(i.storageKey);
    await audit(user.id, "delete", "Product", id);
    revalidateStore();
    redirect("/admin/products?ok=Product deleted");
  });
}

export async function uploadImages(fd: FormData) {
  const user = await requireStaff();
  const productId = str(fd, "productId", 40);
  await run(`/admin/products/${productId}#images`, async () => {
    const files = fd.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
    if (!files.length) throw new AdminInputError("Choose at least one image.");
    if (files.length > 12) throw new AdminInputError("Upload at most 12 images at a time.");
    const kind = (["PRODUCT", "LIFESTYLE", "DETAIL"].includes(str(fd, "kind")) ? str(fd, "kind") : "PRODUCT") as ImageKind;
    const alt = str(fd, "alt", 300);
    const max = await db.productImage.aggregate({ where: { productId }, _max: { sortOrder: true } });
    let order = (max._max.sortOrder ?? -1) + 1;
    for (const f of files) {
      const s = await storeImage(f, "products");
      await db.productImage.create({ data: { productId, url: s.url, storageKey: s.key, width: s.width, height: s.height, alt, kind, sortOrder: order++ } });
    }
    await audit(user.id, "upload", "ProductImage", productId, { count: files.length });
    revalidateStore();
    return `${files.length} image(s) uploaded`;
  });
}

export async function updateImage(fd: FormData) {
  await requireStaff();
  const id = str(fd, "id", 40);
  const img = await db.productImage.findUnique({ where: { id } });
  if (!img) redirect("/admin/products");
  await run(`/admin/products/${img.productId}#images`, async () => {
    const op = str(fd, "op", 10);
    if (op === "delete") {
      await db.productImage.delete({ where: { id } });
      await deleteStoredImage(img.storageKey);
      revalidateStore();
      return "Image removed";
    }
    if (op === "up" || op === "down") {
      const list = await db.productImage.findMany({ where: { productId: img.productId }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
      const i = list.findIndex((x) => x.id === id);
      const j = op === "up" ? i - 1 : i + 1;
      if (j >= 0 && j < list.length) [list[i], list[j]] = [list[j], list[i]];
      await db.$transaction(list.map((x, k) => db.productImage.update({ where: { id: x.id }, data: { sortOrder: k } })));
      revalidateStore();
      return "Order updated";
    }
    const kind = str(fd, "kind") as ImageKind;
    await db.productImage.update({ where: { id }, data: { alt: str(fd, "alt", 300), ...(["PRODUCT", "LIFESTYLE", "DETAIL"].includes(kind) ? { kind } : {}) } });
    revalidateStore();
    return "Image updated";
  });
}

export async function saveVariant(fd: FormData) {
  const user = await requireStaff();
  const productId = str(fd, "productId", 40);
  const id = str(fd, "id", 40);
  await run(`/admin/products/${productId}#variants`, async () => {
    const sku = str(fd, "sku", 60).toUpperCase();
    if (!/^[A-Z0-9._-]{2,60}$/.test(sku)) throw new AdminInputError("SKU: letters, digits, . _ - only");
    const options: Record<string, string> = {};
    for (const line of str(fd, "options", 1000).split("\n")) {
      const [k, ...v] = line.split(":");
      if (k?.trim() && v.join(":").trim()) options[k.trim().slice(0, 40)] = v.join(":").trim().slice(0, 80);
    }
    const data = {
      sku, title: str(fd, "title", 120) || Object.values(options).join(" / ") || "Default", options,
      price: money(fd, "price"), allowBackorder: bool(fd, "allowBackorder"), weightKg: dec(fd, "weightKg"),
      isActive: bool(fd, "isActive"), isDefault: bool(fd, "isDefault"), sortOrder: int(fd, "sortOrder") ?? 0,
    };
    await db.$transaction(async (tx) => {
      if (data.isDefault) await tx.productVariant.updateMany({ where: { productId, NOT: id ? { id } : undefined }, data: { isDefault: false } });
      if (id) await tx.productVariant.update({ where: { id }, data });
      else {
        const stock = int(fd, "stock", { min: 0 }) ?? 0;
        const v = await tx.productVariant.create({ data: { ...data, productId, stock } });
        if (stock) await tx.inventoryMovement.create({ data: { variantId: v.id, delta: stock, reason: "RESTOCK", actorId: user.id, note: "Initial stock" } });
      }
    });
    await audit(user.id, id ? "update" : "create", "ProductVariant", id || sku);
    revalidateStore();
  });
}

export async function deleteVariant(fd: FormData) {
  const user = await requireStaff();
  const id = str(fd, "id", 40);
  const v = await db.productVariant.findUnique({ where: { id }, include: { _count: { select: { cartItems: true } } } });
  if (!v) redirect("/admin/products");
  await run(`/admin/products/${v.productId}#variants`, async () => {
    const count = await db.productVariant.count({ where: { productId: v.productId } });
    if (count <= 1) throw new AdminInputError("A product needs at least one variant. Deactivate it instead.");
    const sold = await db.orderItem.count({ where: { variantId: id } });
    if (sold) { await db.productVariant.update({ where: { id }, data: { isActive: false } }); return "Variant has orders; it was deactivated instead."; }
    await db.productVariant.delete({ where: { id } });
    await audit(user.id, "delete", "ProductVariant", id);
    revalidateStore();
    return "Variant deleted";
  });
}

export async function adjustStock(fd: FormData) {
  const user = await requireStaff();
  const id = str(fd, "variantId", 40);
  const back = str(fd, "back", 200) || "/admin/inventory";
  await run(back.startsWith("/admin") ? back : "/admin/inventory", async () => {
    const mode = str(fd, "mode", 10);
    const n = int(fd, "amount");
    if (n === null) throw new AdminInputError("Enter a quantity.");
    const reason = ["RESTOCK", "ADJUSTMENT", "RETURN"].includes(str(fd, "reason")) ? str(fd, "reason") : "ADJUSTMENT";
    await db.$transaction(async (tx) => {
      const v = await tx.productVariant.findUniqueOrThrow({ where: { id } });
      const delta = mode === "set" ? n - v.stock : n;
      if (v.stock + delta < 0) throw new AdminInputError("Stock cannot go below zero.");
      if (delta === 0) return;
      await tx.productVariant.update({ where: { id }, data: { stock: { increment: delta } } });
      await tx.inventoryMovement.create({ data: { variantId: id, delta, reason, actorId: user.id, note: optStr(fd, "note", 300) } });
    });
    revalidateStore();
    return "Stock updated";
  });
}

/** Accepts YouTube / Vimeo pages or a direct HTTPS .mp4/.webm file. */
function videoLink(raw: string): string {
  let u: URL;
  try { u = new URL(raw); } catch { throw new AdminInputError("Video link: enter a full URL (https://…)."); }
  if (u.protocol !== "https:") throw new AdminInputError("Video link: HTTPS only.");
  const host = u.hostname.replace(/^www\./, "");
  const ok = /^(youtube\.com|m\.youtube\.com|youtu\.be|vimeo\.com|player\.vimeo\.com)$/.test(host) || /\.(mp4|webm)$/i.test(u.pathname);
  if (!ok) throw new AdminInputError("Video link: use a YouTube or Vimeo link, or a direct .mp4 / .webm file.");
  return u.toString();
}

export async function addVideoLink(fd: FormData) {
  const user = await requireStaff();
  const productId = str(fd, "productId", 40);
  await run(`/admin/products/${productId}#videos`, async () => {
    const url = videoLink(str(fd, "url", 500));
    const max = await db.productVideo.aggregate({ where: { productId }, _max: { sortOrder: true } });
    await db.productVideo.create({ data: { productId, url, title: str(fd, "title", 200), sortOrder: (max._max.sortOrder ?? -1) + 1 } });
    await audit(user.id, "create", "ProductVideo", productId, { url });
    revalidateStore();
    return "Video added";
  });
}

export async function updateVideo(fd: FormData) {
  const user = await requireStaff();
  const id = str(fd, "id", 40);
  const v = await db.productVideo.findUnique({ where: { id } });
  if (!v) redirect("/admin/products");
  await run(`/admin/products/${v.productId}#videos`, async () => {
    const op = str(fd, "op", 10);
    if (op === "delete") {
      await db.productVideo.delete({ where: { id } });
      await deleteStoredImage(v.storageKey);
      await audit(user.id, "delete", "ProductVideo", v.productId, { url: v.url });
      revalidateStore();
      return "Video removed";
    }
    if (op === "up" || op === "down") {
      const list = await db.productVideo.findMany({ where: { productId: v.productId }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
      const i = list.findIndex((x) => x.id === id);
      const j = op === "up" ? i - 1 : i + 1;
      if (j >= 0 && j < list.length) [list[i], list[j]] = [list[j], list[i]];
      await db.$transaction(list.map((x, k) => db.productVideo.update({ where: { id: x.id }, data: { sortOrder: k } })));
      revalidateStore();
      return "Order updated";
    }
    await db.productVideo.update({ where: { id }, data: { title: str(fd, "title", 200) } });
    revalidateStore();
    return "Video updated";
  });
}
