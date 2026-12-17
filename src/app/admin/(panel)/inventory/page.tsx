import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getSetting } from "@/lib/services/settings";
import { Flash, PageHeader, Pager, Pill, Table, Td, one, type SP } from "@/components/admin/ui";
import { Submit } from "@/components/admin/client";
import { adjustStock } from "../../_actions/products";

export const metadata = { title: "Inventory" };
const PER = 50;

export default async function Inventory({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const q = one(sp.q).trim().slice(0, 80), low = one(sp.low) === "1";
  const page = Math.max(1, Number(one(sp.page)) || 1);
  const store = await getSetting("store");
  const where: Prisma.ProductVariantWhereInput = {
    ...(q ? { OR: [{ sku: { contains: q, mode: "insensitive" } }, { product: { translations: { some: { name: { contains: q, mode: "insensitive" } } } } }] } : {}),
    ...(low ? { stock: { lte: store.lowStockThreshold }, allowBackorder: false, isActive: true } : {}),
  };
  const [rows, total, movements] = await Promise.all([
    db.productVariant.findMany({ where, orderBy: [{ stock: "asc" }, { sku: "asc" }], skip: (page - 1) * PER, take: PER, include: { product: { select: { id: true, status: true, translations: { where: { locale: "en" }, select: { name: true } } } } } }),
    db.productVariant.count({ where }),
    db.inventoryMovement.findMany({ orderBy: { createdAt: "desc" }, take: 30, include: { variant: { select: { sku: true } } } }),
  ]);
  const back = `/admin/inventory?${new URLSearchParams({ ...(q && { q }), ...(low && { low: "1" }), page: String(page) })}`;
  return (
    <>
      <PageHeader title="Inventory" intro={`Stock is reserved when an order is placed and released if it is cancelled or expires unpaid. Low-stock threshold: ${store.lowStockThreshold}.`} />
      <Flash sp={{ ok: one(sp.ok), err: one(sp.err) }} />
      <form className="mb-5 flex flex-wrap items-center gap-3" role="search">
        <input name="q" defaultValue={q} placeholder="SKU or product" className="input max-w-xs" aria-label="Search inventory" />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="low" value="1" defaultChecked={low} className="checkbox" />Low stock only</label>
        <button className="btn-outline btn-sm">Filter</button>
      </form>
      <Table head={["SKU", "Product", "Stock", "Policy", "Adjust"]} empty={!rows.length}>
        {rows.map((v) => (
          <tr key={v.id}>
            <Td className="font-medium">{v.sku}<p className="text-xs font-normal text-muted">{v.title}</p></Td>
            <Td><Link href={`/admin/products/${v.product.id}#variants`} className="hover:underline">{v.product.translations[0]?.name ?? "—"}</Link> {v.product.status !== "PUBLISHED" && <Pill>{v.product.status}</Pill>}</Td>
            <Td><span className={v.stock <= store.lowStockThreshold && !v.allowBackorder ? "font-medium text-danger" : ""}>{v.stock}</span></Td>
            <Td>{v.allowBackorder ? "Made to order" : "Stock only"}{!v.isActive && " · inactive"}</Td>
            <Td>
              <form action={adjustStock} className="flex flex-wrap gap-2">
                <input type="hidden" name="variantId" value={v.id} /><input type="hidden" name="back" value={back} />
                <select name="mode" className="input w-auto py-1 text-xs" aria-label="Operation"><option value="add">±</option><option value="set">Set</option></select>
                <input name="amount" type="number" required className="input w-20 py-1 text-xs" aria-label="Quantity" />
                <select name="reason" className="input w-auto py-1 text-xs" aria-label="Reason"><option value="RESTOCK">Restock</option><option value="ADJUSTMENT">Adjustment</option><option value="RETURN">Return</option></select>
                <Submit className="btn-outline btn-sm">Apply</Submit>
              </form>
            </Td>
          </tr>
        ))}
      </Table>
      <Pager page={page} pages={Math.ceil(total / PER)} href={(p) => `/admin/inventory?${new URLSearchParams({ ...(q && { q }), ...(low && { low: "1" }), page: String(p) })}`} />
      <h2 className="mt-10 mb-3 font-serif text-2xl">Recent movements</h2>
      <Table head={["When", "SKU", "Change", "Reason", "Order / note"]} empty={!movements.length}>
        {movements.map((m) => <tr key={m.id}><Td>{m.createdAt.toISOString().slice(0, 16).replace("T", " ")}</Td><Td>{m.variant.sku}</Td><Td className={m.delta < 0 ? "text-danger" : "text-success"}>{m.delta > 0 ? `+${m.delta}` : m.delta}</Td><Td>{m.reason}</Td><Td>{m.orderId ? <Link className="link" href={`/admin/orders/${m.orderId}`}>order</Link> : m.note ?? ""}</Td></tr>)}
      </Table>
    </>
  );
}
