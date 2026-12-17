import { db } from "@/lib/db";
import { Flash, PageHeader, one, type SP } from "@/components/admin/ui";
import { ProductForm } from "@/components/admin/ProductForm";
import { createProduct } from "../../../_actions/products";

export const metadata = { title: "New product" };

export default async function NewProduct({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const [categories, collections] = await Promise.all([
    db.category.findMany({ orderBy: [{ parentId: { sort: "asc", nulls: "first" } }, { sortOrder: "asc" }], include: { translations: true } }),
    db.collection.findMany({ orderBy: { sortOrder: "asc" }, include: { translations: true } }),
  ]);
  return (
    <>
      <PageHeader title="New product" intro="Images and additional variants can be added after creating the product." />
      <Flash sp={{ ok: one(sp.ok), err: one(sp.err) }} />
      <ProductForm categories={categories} collections={collections} action={createProduct} />
    </>
  );
}
