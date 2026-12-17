import Link from "next/link";
import { db } from "@/lib/db";
import { Flash, PageHeader, Pill, one, type SP } from "@/components/admin/ui";
import { moderateReview } from "../../_actions/cms";

export const metadata = { title: "Reviews" };

export default async function Reviews({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const status = (["PENDING", "APPROVED", "REJECTED"].includes(one(sp.status)) ? one(sp.status) : "PENDING") as "PENDING" | "APPROVED" | "REJECTED";
  const rows = await db.review.findMany({ where: { status }, orderBy: { createdAt: "desc" }, take: 100, include: { product: { select: { id: true, slug: true, translations: { where: { locale: "en" }, select: { name: true } } } } } });
  return (
    <>
      <PageHeader title="Reviews" intro="Reviews appear on product pages only after approval. “Verified purchase” is set automatically when the reviewer bought the product." />
      <Flash sp={{ ok: one(sp.ok), err: one(sp.err) }} />
      <nav className="mb-6 flex gap-2 border-b border-line" aria-label="Review status">
        {["PENDING", "APPROVED", "REJECTED"].map((s) => <Link key={s} href={`/admin/reviews?status=${s}`} aria-current={status === s ? "page" : undefined} className={`-mb-px border-b-2 px-4 py-2.5 text-sm ${status === s ? "border-accent" : "border-transparent text-muted"}`}>{s.toLowerCase()}</Link>)}
      </nav>
      {!rows.length && <p className="text-sm text-muted">No reviews.</p>}
      <div className="space-y-4">
        {rows.map((r) => (
          <article key={r.id} className="card p-5">
            <header className="flex flex-wrap items-center gap-3 text-sm">
              <span aria-label={`${r.rating} out of 5`} className="text-gold">{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</span>
              <strong className="font-medium">{r.title}</strong><span className="text-muted">by {r.authorName} · {r.createdAt.toISOString().slice(0, 10)}</span>
              {r.verifiedPurchase && <Pill tone="ok">Verified purchase</Pill>}
              <Link href={`/admin/products/${r.product.id}`} className="link ms-auto">{r.product.translations[0]?.name ?? r.product.slug}</Link>
            </header>
            <p className="mt-3 whitespace-pre-line text-sm">{r.body}</p>
            <form action={moderateReview} className="mt-4 flex flex-wrap gap-2">
              <input type="hidden" name="id" value={r.id} />
              {r.status !== "APPROVED" && <button name="op" value="APPROVED" className="btn-primary btn-sm">Approve</button>}
              {r.status !== "REJECTED" && <button name="op" value="REJECTED" className="btn-outline btn-sm">Reject</button>}
              <button name="op" value="delete" className="btn-outline btn-sm text-danger">Delete</button>
            </form>
          </article>
        ))}
      </div>
    </>
  );
}
