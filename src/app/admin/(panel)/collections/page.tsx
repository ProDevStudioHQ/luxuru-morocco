import { db } from "@/lib/db";
import { Flash, PageHeader, Pill, one, type SP } from "@/components/admin/ui";
import { Submit } from "@/components/admin/client";
import { TaxonomyForm } from "@/components/admin/TaxonomyForm";
import { deleteCollection, saveCollection } from "../../_actions/taxonomy";

export const metadata = { title: "Collections" };

export default async function CollectionsAdmin({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const cols = await db.collection.findMany({ orderBy: { sortOrder: "asc" }, include: { translations: true, _count: { select: { products: true } } } });
  return (
    <>
      <PageHeader title="Collections" intro="Curated groupings across categories (e.g. an exclusive series). Assign products from the product editor." />
      <Flash sp={{ ok: one(sp.ok), err: one(sp.err) }} />
      <div className="space-y-4">
        {cols.map((c) => (
          <details key={c.id} className="rounded-sm border border-line bg-white">
            <summary className="flex cursor-pointer flex-wrap items-center gap-3 px-5 py-3 text-sm">
              <strong className="font-medium">{c.translations.find((t) => t.locale === "en")?.name ?? c.slug}</strong><span className="text-muted">/collection/{c.slug}</span>
              <span className="text-muted">{c._count.products} product(s)</span>{!c.isPublished && <Pill tone="bad">Hidden</Pill>}
            </summary>
            <div className="border-t border-line p-4">
              <TaxonomyForm title="Edit collection" item={c} action={saveCollection} />
              <form action={deleteCollection} className="mt-3"><input type="hidden" name="id" value={c.id} /><Submit className="text-xs text-danger underline" confirm="Delete this collection? Products are kept.">Delete collection</Submit></form>
            </div>
          </details>
        ))}
        <TaxonomyForm title="New collection" action={saveCollection} />
      </div>
    </>
  );
}
