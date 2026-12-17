import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { decimalsFor, formatMoney, toMajorString } from "@/lib/money";
import { Area, Check, Field, Flash, PageHeader, Pill, Section, Select, one, type SP } from "@/components/admin/ui";
import { Submit } from "@/components/admin/client";
import { ProductForm } from "@/components/admin/ProductForm";
import { addVideoLink, adjustStock, deleteProduct, deleteVariant, saveProduct, saveVariant, updateImage, updateVideo, uploadImages } from "../../../_actions/products";

export const metadata = { title: "Edit product" };

export default async function EditProduct({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const { id } = await params;
  const sp = await searchParams;
  const [p, categories, collections] = await Promise.all([
    db.product.findUnique({ where: { id }, include: { translations: true, collections: { select: { collectionId: true } }, images: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }, videos: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }, variants: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] } } }),
    db.category.findMany({ include: { translations: true }, orderBy: { sortOrder: "asc" } }),
    db.collection.findMany({ orderBy: { sortOrder: "asc" }, include: { translations: true } }),
  ]);
  if (!p) notFound();
  const name = p.translations.find((t) => t.locale === "en")?.name ?? p.slug;
  const d = decimalsFor(env.baseCurrency);
  const opts = (o: unknown) => Object.entries((o ?? {}) as Record<string, string>).map(([k, v]) => `${k}: ${v}`).join("\n");

  return (
    <>
      <PageHeader title={name} intro={<>/{p.slug} {p.isDemo && <Pill tone="warn">Demo content</Pill>} <Pill tone={p.status === "PUBLISHED" ? "ok" : "neutral"}>{p.status}</Pill></>}
        actions={<>{p.status === "PUBLISHED" && <Link className="btn-outline btn-sm" href={`/en/product/${p.slug}`} target="_blank">View ↗</Link>}
          <form action={deleteProduct}><input type="hidden" name="id" value={p.id} /><Submit className="btn-outline btn-sm text-danger" confirm="Delete this product? Products with orders are archived instead.">Delete</Submit></form></>} />
      <Flash sp={{ ok: one(sp.ok), err: one(sp.err) }} />

      <div className="space-y-8">
        <Section title={`Images (${p.images.length})`}>
          <div id="images" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {p.images.map((img, i) => (
              <div key={img.id} className="rounded-sm border border-line p-3">
                <div className="relative aspect-[4/5] bg-sand"><Image src={img.url} alt={img.alt} fill sizes="240px" className="object-cover" /></div>
                <form action={updateImage} className="mt-3 grid gap-2">
                  <input type="hidden" name="id" value={img.id} />
                  <input name="alt" defaultValue={img.alt} placeholder="Alt text (describe the image)" aria-label="Alt text" className="input text-xs" />
                  <select name="kind" defaultValue={img.kind} className="input text-xs" aria-label="Image type"><option value="PRODUCT">Product</option><option value="LIFESTYLE">Lifestyle</option><option value="DETAIL">Detail</option></select>
                  <div className="flex flex-wrap gap-1">
                    <button name="op" value="save" className="btn-outline btn-sm">Save</button>
                    <button name="op" value="up" disabled={i === 0} className="btn-outline btn-sm" aria-label="Move earlier">↑</button>
                    <button name="op" value="down" disabled={i === p.images.length - 1} className="btn-outline btn-sm" aria-label="Move later">↓</button>
                    <button name="op" value="delete" className="btn-outline btn-sm text-danger">Remove</button>
                  </div>
                  {i === 0 && <p className="text-[11px] text-muted">Main image</p>}
                </form>
              </div>
            ))}
          </div>
          <form action={uploadImages} className="mt-6 grid gap-4 border-t border-line pt-6 md:grid-cols-[1fr_1fr_160px_auto] md:items-end">
            <input type="hidden" name="productId" value={p.id} />
            <label><span className="label">Images (JPEG, PNG, WebP, AVIF · max 10 MB)</span><input type="file" name="files" multiple accept="image/jpeg,image/png,image/webp,image/avif" className="input" required /></label>
            <Field label="Alt text" name="alt" placeholder="e.g. Round zellige table in green, top view" />
            <Select label="Type" name="kind" options={[["PRODUCT", "Product"], ["LIFESTYLE", "Lifestyle"], ["DETAIL", "Detail"]]} />
            <Submit className="btn-primary">Upload</Submit>
          </form>
        </Section>

        <Section title={`Videos (${p.videos.length})`}>
          <div id="videos" className="scroll-mt-24">
            {p.videos.length === 0 && <p className="text-sm text-muted">No videos yet. Shoppers see videos in the product gallery, after the main photo, marked with a play icon.</p>}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {p.videos.map((v, i) => {
                const file = !!v.storageKey || /\.(mp4|webm)(\?|$)/i.test(v.url);
                return (
                  <div key={v.id} className="rounded-sm border border-line p-3">
                    <div className="relative aspect-video overflow-hidden bg-ink text-white">
                      {file ? <video src={v.url} className="size-full object-cover" controls preload="metadata" /> : (
                        <a href={v.url} target="_blank" rel="noopener noreferrer" className="flex size-full flex-col items-center justify-center gap-1 p-3 text-center text-xs">▶ {new URL(v.url).hostname.replace(/^www\./, "")}<span className="break-all text-white/60">{v.url}</span></a>
                      )}
                    </div>
                    <form action={updateVideo} className="mt-3 grid gap-2">
                      <input type="hidden" name="id" value={v.id} />
                      <input name="title" defaultValue={v.title} placeholder="Title (screen readers, e.g. Zellige table close-up)" aria-label="Video title" className="input text-xs" />
                      <div className="flex flex-wrap gap-1">
                        <button name="op" value="save" className="btn-outline btn-sm">Save</button>
                        <button name="op" value="up" disabled={i === 0} className="btn-outline btn-sm" aria-label="Move earlier">↑</button>
                        <button name="op" value="down" disabled={i === p.videos.length - 1} className="btn-outline btn-sm" aria-label="Move later">↓</button>
                        <button name="op" value="delete" className="btn-outline btn-sm text-danger">Remove</button>
                      </div>
                      <p className="text-[11px] text-muted">{v.storageKey ? "Uploaded file" : "External link"}</p>
                    </form>
                  </div>
                );
              })}
            </div>
            <div className="mt-6 grid gap-6 border-t border-line pt-6 lg:grid-cols-2">
              <form action={`/api/admin/products/${p.id}/videos`} method="post" encType="multipart/form-data" className="grid gap-3">
                <p className="text-sm font-medium">Upload a video file</p>
                <label><span className="label">MP4 or WebM · max 100 MB</span><input type="file" name="file" accept="video/mp4,video/webm" className="input" required /></label>
                <Field label="Title" name="title" placeholder="e.g. The table in daylight" />
                <div><button type="submit" className="btn-primary">Upload video</button></div>
              </form>
              <form action={addVideoLink} className="grid gap-3">
                <input type="hidden" name="productId" value={p.id} />
                <p className="text-sm font-medium">Or add a link</p>
                <Field label="YouTube, Vimeo or direct .mp4 / .webm (HTTPS)" name="url" type="url" required placeholder="https://www.youtube.com/watch?v=…" />
                <Field label="Title" name="title" placeholder="e.g. How the mosaic is set" />
                <div><Submit className="btn-primary">Add link</Submit></div>
              </form>
            </div>
          </div>
        </Section>

        <Section title="Variants & stock">
          <div id="variants" className="space-y-4">
            {p.variants.map((v) => (
              <details key={v.id} className="rounded-sm border border-line">
                <summary className="flex cursor-pointer flex-wrap items-center gap-4 px-4 py-3 text-sm">
                  <strong className="font-medium">{v.sku}</strong><span>{v.title}</span>
                  <span className="text-muted">{formatMoney(v.price ?? p.basePrice, env.baseCurrency)}</span>
                  <span className={v.stock <= 0 ? "text-danger" : ""}>Stock {v.stock}</span>
                  {v.isDefault && <Pill>Default</Pill>}{!v.isActive && <Pill tone="bad">Inactive</Pill>}
                </summary>
                <div className="grid gap-6 border-t border-line p-4 lg:grid-cols-2">
                  <form action={saveVariant} className="grid gap-3 sm:grid-cols-2">
                    <input type="hidden" name="productId" value={p.id} /><input type="hidden" name="id" value={v.id} />
                    <Field label="SKU" name="sku" defaultValue={v.sku} required />
                    <Field label="Title" name="title" defaultValue={v.title} />
                    <Field label={`Price override (${env.baseCurrency})`} name="price" inputMode="decimal" defaultValue={v.price === null ? "" : toMajorString(v.price, d)} help="Empty = product price" />
                    <Field label="Weight (kg)" name="weightKg" inputMode="decimal" defaultValue={v.weightKg?.toString() ?? ""} />
                    <Area label="Options" name="options" defaultValue={opts(v.options)} className="sm:col-span-2" help="One per line, e.g.  Size: 60 × 90 cm  /  Frame: Walnut" />
                    <Field label="Sort" name="sortOrder" type="number" defaultValue={v.sortOrder} />
                    <div className="grid gap-2 pt-5"><Check label="Active" name="isActive" defaultChecked={v.isActive} /><Check label="Default" name="isDefault" defaultChecked={v.isDefault} /><Check label="Allow backorder (made to order)" name="allowBackorder" defaultChecked={v.allowBackorder} /></div>
                    <div className="flex gap-2 sm:col-span-2"><Submit className="btn-primary btn-sm">Save variant</Submit></div>
                  </form>
                  <div className="space-y-4">
                    <form action={adjustStock} className="grid gap-3 rounded-sm bg-ivory p-4 sm:grid-cols-2">
                      <input type="hidden" name="variantId" value={v.id} /><input type="hidden" name="back" value={`/admin/products/${p.id}#variants`} />
                      <Select label="Operation" name="mode" options={[["add", "Add / remove (±)"], ["set", "Set exact count"]]} />
                      <Field label="Quantity" name="amount" type="number" required />
                      <Select label="Reason" name="reason" options={[["RESTOCK", "Restock"], ["ADJUSTMENT", "Adjustment"], ["RETURN", "Return"]]} />
                      <Field label="Note" name="note" />
                      <Submit className="btn-outline btn-sm sm:col-span-2">Update stock</Submit>
                    </form>
                    <form action={deleteVariant}><input type="hidden" name="id" value={v.id} /><Submit className="text-xs text-danger underline" confirm="Delete this variant?">Delete variant</Submit></form>
                  </div>
                </div>
              </details>
            ))}
            <details className="rounded-sm border border-dashed border-line">
              <summary className="cursor-pointer px-4 py-3 text-sm">+ Add variant</summary>
              <form action={saveVariant} className="grid gap-3 border-t border-line p-4 sm:grid-cols-2 lg:grid-cols-4">
                <input type="hidden" name="productId" value={p.id} />
                <Field label="SKU" name="sku" required />
                <Field label="Title" name="title" />
                <Field label={`Price override (${env.baseCurrency})`} name="price" inputMode="decimal" />
                <Field label="Initial stock" name="stock" type="number" min={0} defaultValue={0} />
                <Area label="Options" name="options" className="sm:col-span-2" help="One per line, e.g.  Diameter: 100 cm" />
                <div className="grid gap-2 pt-5"><Check label="Active" name="isActive" defaultChecked /><Check label="Allow backorder" name="allowBackorder" /></div>
                <div className="pt-5"><Submit className="btn-primary btn-sm">Add variant</Submit></div>
              </form>
            </details>
          </div>
        </Section>

        <ProductForm product={p} categories={categories} collections={collections} action={saveProduct} />
      </div>
    </>
  );
}
