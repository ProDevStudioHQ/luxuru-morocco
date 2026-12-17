import Link from "next/link";
import Image from "next/image";
import type { Prisma, ProductStatus, ProductType } from "@prisma/client";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { formatMoney } from "@/lib/money";
import { Flash, PageHeader, Pager, Pill, Table, Td, one, type SP } from "@/components/admin/ui";

export const metadata = { title: "Products" };
const PER = 30;

export default async function ProductsAdmin({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const q = one(sp.q).trim().slice(0, 80), status = one(sp.status), type = one(sp.type);
  const page = Math.max(1, Number(one(sp.page)) || 1);
  const where: Prisma.ProductWhereInput = {
    ...(status ? { status: status as ProductStatus } : {}), ...(type ? { type: type as ProductType } : {}),
    ...(q ? { OR: [{ slug: { contains: q, mode: "insensitive" } }, { translations: { some: { name: { contains: q, mode: "insensitive" } } } }, { variants: { some: { sku: { contains: q, mode: "insensitive" } } } }] } : {}),
  };
  const [rows, total] = await Promise.all([
    db.product.findMany({ where, orderBy: [{ updatedAt: "desc" }], skip: (page - 1) * PER, take: PER,
      include: { translations: { where: { locale: "en" } }, images: { orderBy: { sortOrder: "asc" }, take: 1 }, variants: { select: { stock: true, sku: true } }, category: { include: { translations: { where: { locale: "en" } } } } } }),
    db.product.count({ where }),
  ]);
  const qs = (p: number) => `/admin/products?${new URLSearchParams({ ...(q && { q }), ...(status && { status }), ...(type && { type }), page: String(p) })}`;
  return (
    <>
      <PageHeader title="Products" intro={`${total} product(s). Prices in ${env.baseCurrency} (base currency).`} actions={<Link href="/admin/products/new" className="btn-primary btn-sm">New product</Link>} />
      <Flash sp={{ ok: one(sp.ok), err: one(sp.err) }} />
      <form className="mb-5 flex flex-wrap gap-3" role="search">
        <input name="q" defaultValue={q} placeholder="Search name, slug or SKU" className="input max-w-xs" aria-label="Search products" />
        <select name="status" defaultValue={status} className="input w-auto" aria-label="Status"><option value="">All statuses</option><option>DRAFT</option><option>PUBLISHED</option><option>ARCHIVED</option></select>
        <select name="type" defaultValue={type} className="input w-auto" aria-label="Type"><option value="">All types</option><option>TABLE</option><option>ART</option><option>OTHER</option></select>
        <button className="btn-outline btn-sm">Filter</button>
      </form>
      <Table head={["", "Product", "Category", "Price", "Stock", "Status"]} empty={!rows.length}>
        {rows.map((p) => {
          const stock = p.variants.reduce((s, v) => s + v.stock, 0);
          return (
            <tr key={p.id}>
              <Td className="w-16"><div className="relative aspect-square w-12 overflow-hidden bg-sand">{p.images[0] && <Image src={p.images[0].url} alt="" fill sizes="48px" className="object-cover" />}</div></Td>
              <Td><Link href={`/admin/products/${p.id}`} className="font-medium hover:underline">{p.translations[0]?.name ?? p.slug}</Link><p className="text-xs text-muted">{p.variants.map((v) => v.sku).join(", ")}</p>{p.isDemo && <Pill tone="warn">Demo</Pill>}</Td>
              <Td>{p.category?.translations[0]?.name ?? "—"}</Td>
              <Td>{p.isQuoteOnly ? "Quote" : formatMoney(p.basePrice, env.baseCurrency)}</Td>
              <Td><span className={stock <= 0 ? "text-danger" : ""}>{stock}</span></Td>
              <Td><Pill tone={p.status === "PUBLISHED" ? "ok" : p.status === "ARCHIVED" ? "bad" : "neutral"}>{p.status}</Pill></Td>
            </tr>
          );
        })}
      </Table>
      <Pager page={page} pages={Math.ceil(total / PER)} href={qs} />
    </>
  );
}
