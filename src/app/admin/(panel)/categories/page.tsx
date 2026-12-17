import { db } from "@/lib/db";
import { Flash, PageHeader, Pill, Select, one, type SP } from "@/components/admin/ui";
import { Submit } from "@/components/admin/client";
import { TaxonomyForm } from "@/components/admin/TaxonomyForm";
import { deleteCategory, saveCategory } from "../../_actions/taxonomy";

export const metadata = { title: "Categories" };

export default async function CategoriesAdmin({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const cats = await db.category.findMany({ orderBy: { sortOrder: "asc" }, include: { translations: true, _count: { select: { products: true } } } });
  const en = (c: (typeof cats)[number]) => c.translations.find((t) => t.locale === "en")?.name ?? c.slug;
  const roots = cats.filter((c) => !c.parentId);
  const ordered = roots.flatMap((r) => [r, ...cats.filter((c) => c.parentId === r.id)]).concat(cats.filter((c) => c.parentId && !roots.some((r) => r.id === c.parentId)));
  const parentSelect = (current?: { id: string; parentId: string | null }) => (
    <Select label="Parent" name="parentId" defaultValue={current?.parentId ?? ""} options={[["", "— top level —"], ...roots.filter((r) => r.id !== current?.id).map((r) => [r.id, en(r)] as [string, string])]} />
  );
  return (
    <>
      <PageHeader title="Categories" intro="Two-level catalog tree. Names, introductions and SEO fields are translatable." />
      <Flash sp={{ ok: one(sp.ok), err: one(sp.err) }} />
      <div className="space-y-4">
        {ordered.map((c) => (
          <details key={c.id} className={`rounded-sm border border-line bg-white ${c.parentId ? "ms-6" : ""}`}>
            <summary className="flex cursor-pointer flex-wrap items-center gap-3 px-5 py-3 text-sm">
              <strong className="font-medium">{en(c)}</strong><span className="text-muted">/{c.slug}</span><span className="text-muted">{c._count.products} product(s)</span>
              {!c.isPublished && <Pill tone="bad">Hidden</Pill>}
              {c.translations.length < 3 && <Pill tone="warn">{3 - c.translations.length} translation(s) missing</Pill>}
            </summary>
            <div className="border-t border-line p-4">
              <TaxonomyForm title="Edit category" item={c} action={saveCategory} extra={parentSelect(c)} />
              <form action={deleteCategory} className="mt-3"><input type="hidden" name="id" value={c.id} /><Submit className="text-xs text-danger underline" confirm="Delete this category?">Delete category</Submit></form>
            </div>
          </details>
        ))}
        <TaxonomyForm title="New category" action={saveCategory} extra={parentSelect()} />
      </div>
    </>
  );
}
