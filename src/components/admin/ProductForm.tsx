import type { Product, ProductTranslation, Category, CategoryTranslation, Collection, CollectionTranslation } from "@prisma/client";
import { env } from "@/lib/env";
import { decimalsFor, toMajorString } from "@/lib/money";
import { Area, Check, Field, Section, Select } from "./ui";
import { Submit } from "./client";

type Cat = Category & { translations: CategoryTranslation[] };
type Col = Collection & { translations: CollectionTranslation[] };
type P = Product & { translations: ProductTranslation[]; collections: { collectionId: string }[] };
const nm = (t: { locale: string; name: string }[], fb: string) => t.find((x) => x.locale === "en")?.name ?? fb;
const LANGS = [["en", "English"], ["fr", "Français"], ["ar", "العربية"]] as const;

export function ProductForm({ product, categories, collections, action }: { product?: P; categories: Cat[]; collections: Col[]; action: (fd: FormData) => Promise<void> }) {
  const p = product;
  const d = decimalsFor(env.baseCurrency);
  const m = (v: number | null | undefined) => (v === null || v === undefined ? "" : toMajorString(v, d));
  const n = (v: unknown) => (v === null || v === undefined ? "" : String(v));
  const t = (l: string) => p?.translations.find((x) => x.locale === l);
  const quoteOpts = Array.isArray(p?.quoteOptions) ? (p!.quoteOptions as { name: string; choices: string[] }[]).map((o) => `${o.name}: ${o.choices.join(" | ")}`).join("\n") : "";
  const roots = categories.filter((c) => !c.parentId);
  const ordered = [...roots.flatMap((r) => [r, ...categories.filter((c) => c.parentId === r.id)]), ...categories.filter((c) => c.parentId && !roots.some((r) => r.id === c.parentId))];
  const catOptions: [string, string][] = [["", "— none —"], ...ordered.map((c) => [c.id, `${c.parentId ? "— " : ""}${nm(c.translations, c.slug)}`] as [string, string])];

  return (
    <form action={action} className="space-y-6">
      {p && <input type="hidden" name="id" value={p.id} />}
      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {LANGS.map(([l, label], i) => (
            <Section key={l} title={`Content — ${label}`} aside={i === 0 ? <span className="text-xs text-muted">English required; French & Arabic fall back to English when empty.</span> : undefined}>
              <details open={i === 0 || !!t(l)}>
                <summary className="mb-4 cursor-pointer text-sm text-muted">{t(l) ? "Edit translation" : "Add translation"}</summary>
                <div className="grid gap-4" dir={l === "ar" ? "rtl" : "ltr"}>
                  <Field label="Name" name={`t.${l}.name`} defaultValue={t(l)?.name ?? ""} required={l === "en"} />
                  <Field label="Short description (cards)" name={`t.${l}.shortDescription`} defaultValue={t(l)?.shortDescription ?? ""} maxLength={300} />
                  <Area label="Description" name={`t.${l}.description`} defaultValue={t(l)?.description ?? ""} help="Plain text; blank lines make paragraphs." />
                  <div className="grid gap-4 md:grid-cols-2">
                    <Area label="Product story" name={`t.${l}.story`} defaultValue={t(l)?.story ?? ""} />
                    <Area label="Craftsmanship" name={`t.${l}.craftsmanship`} defaultValue={t(l)?.craftsmanship ?? ""} />
                    <Area label="Materials" name={`t.${l}.materials`} defaultValue={t(l)?.materials ?? ""} />
                    <Area label="Care instructions" name={`t.${l}.careInstructions`} defaultValue={t(l)?.careInstructions ?? ""} />
                    <Area label="Manufacturing details" name={`t.${l}.manufacturingDetails`} defaultValue={t(l)?.manufacturingDetails ?? ""} />
                    <div className="grid gap-4">
                      <Field label="SEO title" name={`t.${l}.seoTitle`} defaultValue={t(l)?.seoTitle ?? ""} maxLength={70} />
                      <Field label="SEO description" name={`t.${l}.seoDescription`} defaultValue={t(l)?.seoDescription ?? ""} maxLength={170} />
                    </div>
                  </div>
                </div>
              </details>
            </Section>
          ))}

          <Section title="Attributes & dimensions">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Material" name="material" defaultValue={p?.material ?? ""} help="Used by filters" />
              <Field label="Color" name="color" defaultValue={p?.color ?? ""} />
              <Field label="Style" name="style" defaultValue={p?.style ?? ""} />
              <Select label="Orientation (art)" name="orientation" defaultValue={p?.orientation ?? ""} options={[["", "—"], ["portrait", "Portrait"], ["landscape", "Landscape"], ["square", "Square"]]} />
              <Field label="Width (cm)" name="widthCm" inputMode="decimal" defaultValue={n(p?.widthCm)} />
              <Field label="Depth / length (cm)" name="depthCm" inputMode="decimal" defaultValue={n(p?.depthCm)} />
              <Field label="Height (cm)" name="heightCm" inputMode="decimal" defaultValue={n(p?.heightCm)} />
              <Field label="Diameter (cm)" name="diameterCm" inputMode="decimal" defaultValue={n(p?.diameterCm)} />
              <Field label="Product weight (kg)" name="weightKg" inputMode="decimal" defaultValue={n(p?.weightKg)} />
            </div>
          </Section>

          <Section title="Shipping & customs">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Package length (cm)" name="packageLengthCm" inputMode="decimal" defaultValue={n(p?.packageLengthCm)} />
              <Field label="Package width (cm)" name="packageWidthCm" inputMode="decimal" defaultValue={n(p?.packageWidthCm)} />
              <Field label="Package height (cm)" name="packageHeightCm" inputMode="decimal" defaultValue={n(p?.packageHeightCm)} />
              <Field label="Packed weight (kg)" name="packageWeightKg" inputMode="decimal" defaultValue={n(p?.packageWeightKg)} help="Required for weight-based and carrier rates" />
              <Field label="Packages per unit" name="packagesCount" type="number" min={1} max={20} defaultValue={p?.packagesCount ?? 1} />
              <Field label="HS code" name="hsCode" defaultValue={p?.hsCode ?? ""} help="Customs tariff code, 6–10 digits" />
              <Field label="Country of origin" name="countryOfOrigin" defaultValue={p?.countryOfOrigin ?? "MA"} maxLength={2} />
              <Field label="Customs description" name="customsDescription" defaultValue={p?.customsDescription ?? ""} help="e.g. “Handmade wooden table with ceramic tile top”" />
              <div className="flex flex-col gap-3 pt-6"><Check label="Fragile" name="isFragile" defaultChecked={p?.isFragile} /><Check label="Oversized (quote / freight)" name="isOversized" defaultChecked={p?.isOversized} /></div>
              <Area label="Packaging notes" name="packagingNotes" defaultValue={p?.packagingNotes ?? ""} className="sm:col-span-2 lg:col-span-3" />
            </div>
          </Section>

          <Section title="Custom order (quotation)">
            <Check label="Sold by quotation only (no add to bag)" name="isQuoteOnly" defaultChecked={p?.isQuoteOnly} />
            <Area className="mt-4" label="Quotation options" name="quoteOptions" defaultValue={quoteOpts} help="One option per line, e.g.  Diameter: 80 cm | 100 cm | 120 cm" />
          </Section>
        </div>

        <div className="space-y-6">
          <Section title="Publishing">
            <div className="grid gap-4">
              <Select label="Status" name="status" defaultValue={p?.status ?? "DRAFT"} options={[["DRAFT", "Draft"], ["PUBLISHED", "Published"], ["ARCHIVED", "Archived"]]} />
              <Field label="URL slug" name="slug" defaultValue={p?.slug ?? ""} help="Leave empty to generate from the English name" />
              <Select label="Type" name="type" defaultValue={p?.type ?? "TABLE"} options={[["TABLE", "Table"], ["ART", "Artwork"], ["OTHER", "Other"]]} />
              <Select label="Category" name="categoryId" defaultValue={p?.categoryId ?? ""} options={catOptions} />
              <fieldset><legend className="label">Collections</legend>
                <div className="grid gap-2">{collections.map((c) => <Check key={c.id} label={nm(c.translations, c.slug)} name="collections" value={c.id} defaultChecked={p?.collections.some((x) => x.collectionId === c.id)} />)}</div>
              </fieldset>
              <Field label="Sort order" name="sortOrder" type="number" defaultValue={p?.sortOrder ?? 0} />
            </div>
          </Section>
          <Section title="Price">
            <div className="grid gap-4">
              <Field label={`Price (${env.baseCurrency})`} name="basePrice" inputMode="decimal" required defaultValue={m(p?.basePrice)} help="Base accounting currency. Variants can override." />
              <Field label={`Compare-at price (${env.baseCurrency})`} name="compareAtPrice" inputMode="decimal" defaultValue={m(p?.compareAtPrice)} help="Only for genuine previous prices" />
              {!p && <><Field label="SKU" name="sku" help="Default variant SKU" /><Field label="Initial stock" name="stock" type="number" min={0} defaultValue={0} /></>}
            </div>
          </Section>
          <Section title="Labels">
            <div className="grid gap-3">
              <Check label="Handmade" name="isHandmade" defaultChecked={p?.isHandmade ?? true} />
              <Check label="Featured" name="isFeatured" defaultChecked={p?.isFeatured} />
              <Check label="Exclusive" name="isExclusive" defaultChecked={p?.isExclusive} />
              <Check label="Limited edition" name="isLimitedEdition" defaultChecked={p?.isLimitedEdition} help="Only when a real, finite edition exists" />
              <Field label="Edition size" name="editionSize" type="number" min={1} defaultValue={p?.editionSize ?? ""} />
              <Check label="Demo content" name="isDemo" defaultChecked={p?.isDemo ?? false} help="Shown with a “Demo” badge, not indexed, and not purchasable in production" />
            </div>
          </Section>
          <div className="sticky bottom-4"><Submit className="btn-primary w-full">{p ? "Save product" : "Create product"}</Submit></div>
        </div>
      </div>
    </form>
  );
}
