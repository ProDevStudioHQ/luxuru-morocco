"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/session";
import { storeImage } from "@/lib/services/storage";
import { AdminInputError, audit, bool, int, optStr, run, slug, str } from "@/lib/admin/form";

const LOCALES = ["en", "fr", "ar"] as const;
function trs(fd: FormData) {
  return LOCALES.map((locale) => ({
    locale, name: str(fd, `${locale}.name`, 120), description: optStr(fd, `${locale}.description`, 3000),
    seoTitle: optStr(fd, `${locale}.seoTitle`, 70), seoDescription: optStr(fd, `${locale}.seoDescription`, 170),
  })).filter((t) => t.name);
}
async function image(fd: FormData, folder: string): Promise<string | null | undefined> {
  const f = fd.get("image");
  if (f instanceof File && f.size > 0) return (await storeImage(f, folder)).url;
  const url = str(fd, "imageUrl", 500);
  return url || null;
}

export async function saveCategory(fd: FormData) {
  const user = await requireStaff();
  await run("/admin/categories", async () => {
    const id = str(fd, "id", 40);
    const t = trs(fd);
    if (!t.some((x) => x.locale === "en")) throw new AdminInputError("English name is required");
    const parentId = optStr(fd, "parentId", 40);
    if (id && parentId === id) throw new AdminInputError("A category cannot be its own parent");
    const data = { slug: slug(fd, "slug", "en.name"), parentId, sortOrder: int(fd, "sortOrder") ?? 0, isPublished: bool(fd, "isPublished"), imageUrl: await image(fd, "categories") };
    await db.$transaction(async (tx) => {
      const c = id ? await tx.category.update({ where: { id }, data }) : await tx.category.create({ data });
      for (const { locale, ...rest } of t) await tx.categoryTranslation.upsert({ where: { categoryId_locale: { categoryId: c.id, locale } }, create: { categoryId: c.id, locale, ...rest }, update: rest });
      await tx.categoryTranslation.deleteMany({ where: { categoryId: c.id, locale: { notIn: t.map((x) => x.locale) } } });
    });
    await audit(user.id, id ? "update" : "create", "Category", id || data.slug);
    revalidatePath("/", "layout");
  });
}

export async function deleteCategory(fd: FormData) {
  const user = await requireStaff(true);
  await run("/admin/categories", async () => {
    const id = str(fd, "id", 40);
    const [products, children] = await Promise.all([db.product.count({ where: { categoryId: id } }), db.category.count({ where: { parentId: id } })]);
    if (products || children) throw new AdminInputError(`Move its ${products} product(s) and ${children} sub-categor(ies) first, or unpublish it.`);
    await db.category.delete({ where: { id } });
    await audit(user.id, "delete", "Category", id);
    revalidatePath("/", "layout");
    return "Category deleted";
  });
}

export async function saveCollection(fd: FormData) {
  const user = await requireStaff();
  await run("/admin/collections", async () => {
    const id = str(fd, "id", 40);
    const t = trs(fd);
    if (!t.some((x) => x.locale === "en")) throw new AdminInputError("English name is required");
    const data = { slug: slug(fd, "slug", "en.name"), sortOrder: int(fd, "sortOrder") ?? 0, isPublished: bool(fd, "isPublished"), imageUrl: await image(fd, "collections") };
    await db.$transaction(async (tx) => {
      const c = id ? await tx.collection.update({ where: { id }, data }) : await tx.collection.create({ data });
      for (const { locale, ...rest } of t) await tx.collectionTranslation.upsert({ where: { collectionId_locale: { collectionId: c.id, locale } }, create: { collectionId: c.id, locale, ...rest }, update: rest });
      await tx.collectionTranslation.deleteMany({ where: { collectionId: c.id, locale: { notIn: t.map((x) => x.locale) } } });
    });
    await audit(user.id, id ? "update" : "create", "Collection", id || data.slug);
    revalidatePath("/", "layout");
  });
}

export async function deleteCollection(fd: FormData) {
  const user = await requireStaff(true);
  await run("/admin/collections", async () => {
    const id = str(fd, "id", 40);
    await db.collection.delete({ where: { id } });
    await audit(user.id, "delete", "Collection", id);
    revalidatePath("/", "layout");
    return "Collection deleted (products are kept)";
  });
}
