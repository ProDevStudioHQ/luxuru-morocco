import type { ReactNode } from "react";
import { getSetting, type L } from "@/lib/services/settings";
import { Check, Field, Flash, LField, PageHeader, Section, one, type SP } from "@/components/admin/ui";
import { Submit } from "@/components/admin/client";
import { saveHomepage } from "../../_actions/cms";

export const metadata = { title: "Homepage" };

function ImageInput({ name, value, label = "Image" }: { name: string; value?: string; label?: string }) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <Field label={`${label} URL`} name={name} defaultValue={value ?? ""} />
      <label><span className="label">…or upload</span><input type="file" name={`${name}File`} accept="image/jpeg,image/png,image/webp,image/avif" className="input" /></label>
    </div>
  );
}
/** Renders existing rows plus one empty row for adding. Clearing a row's title/image removes it on save. */
function Repeat<T>({ name, items, render, title }: { name: string; items: T[]; render: (item: T | undefined, i: number) => ReactNode; title: (i: number) => string }) {
  return (
    <div className="space-y-4">
      <input type="hidden" name={`${name}.count`} value={items.length + 1} />
      {[...items, undefined].map((it, i) => (
        <fieldset key={i} className={`grid gap-3 rounded-sm border p-4 ${it ? "border-line" : "border-dashed border-line"}`}>
          <legend className="px-1 text-xs uppercase tracking-[0.12em] text-muted">{it ? title(i) : "+ Add"}</legend>
          {render(it, i)}
        </fieldset>
      ))}
    </div>
  );
}

export default async function Homepage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const h = await getSetting("homepage");
  return (
    <>
      <PageHeader title="Homepage" intro="All homepage content and images. Images under /demo/ are illustrative placeholders and should be replaced with your own photography before launch." />
      <Flash sp={{ ok: one(sp.ok), err: one(sp.err) }} />
      <form action={saveHomepage} className="space-y-6">
        <Section title="Hero">
          <div className="grid gap-4">
            <ImageInput name="hero.imageUrl" value={h.hero.imageUrl} />
            <LField label="Image description (alt)" name="hero.imageAlt" value={h.hero.imageAlt} />
            <LField label="Eyebrow" name="hero.eyebrow" value={h.hero.eyebrow} />
            <LField label="Headline" name="hero.title" value={h.hero.title} required />
            <LField label="Description" name="hero.subtitle" value={h.hero.subtitle} area />
            <LField label="Secondary message" name="hero.secondary" value={h.hero.secondary} />
            <LField label="Primary button" name="hero.primaryLabel" value={h.hero.primaryLabel} />
            <Field label="Primary link (path without language, e.g. /shop)" name="hero.primaryHref" defaultValue={h.hero.primaryHref} />
            <LField label="Secondary button" name="hero.secondaryLabel" value={h.hero.secondaryLabel} />
            <Field label="Secondary link" name="hero.secondaryHref" defaultValue={h.hero.secondaryHref} />
          </div>
        </Section>
        <Section title="Collection cards">
          <Repeat name="collections" items={h.collections} title={(i) => `Card ${i + 1}`} render={(c, i) => <>
            <Field label="Category slug" name={`collections.${i}.categorySlug`} defaultValue={c?.categorySlug ?? ""} help="e.g. living-room" />
            <LField label="Title" name={`collections.${i}.title`} value={c?.title} />
            <LField label="Description" name={`collections.${i}.description`} value={c?.description} area />
            <ImageInput name={`collections.${i}.imageUrl`} value={c?.imageUrl} />
          </>} />
        </Section>
        <Section title="Featured products">
          <Field label="Product slugs (comma separated, in order)" name="featuredProductSlugs" defaultValue={h.featuredProductSlugs.join(", ")} help="Leave empty to use products flagged “featured”." />
        </Section>
        <Section title="Craftsmanship section">
          <div className="grid gap-4">
            <LField label="Title" name="craft.title" value={h.craft.title} />
            <LField label="Text" name="craft.body" value={h.craft.body} area />
            <ImageInput name="craft.imageUrl" value={h.craft.imageUrl} />
            <LField label="Image description (alt)" name="craft.imageAlt" value={h.craft.imageAlt} />
            <Repeat name="craft" items={h.craft.details} title={(i) => `Detail ${i + 1}`} render={(d, i) => <>
              <LField label="Title" name={`craft.${i}.title`} value={d?.title} /><LField label="Text" name={`craft.${i}.body`} value={d?.body} area /></>} />
          </div>
        </Section>
        <Section title="Lifestyle gallery">
          <Repeat name="gallery" items={h.gallery} title={(i) => `Image ${i + 1}`} render={(g, i) => <>
            <ImageInput name={`gallery.${i}.imageUrl`} value={g?.imageUrl} /><LField label="Description (alt)" name={`gallery.${i}.alt`} value={g?.alt} />
            <Field label="Linked product slug (optional)" name={`gallery.${i}.productSlug`} defaultValue={g?.productSlug ?? ""} /></>} />
        </Section>
        <Section title="Why choose us">
          <p className="mb-3 text-sm text-muted">Publish only claims you can substantiate.</p>
          <Repeat name="why" items={h.why} title={(i) => `Point ${i + 1}`} render={(w, i) => <><LField label="Title" name={`why.${i}.title`} value={w?.title} /><LField label="Text" name={`why.${i}.body`} value={w?.body} area /></>} />
        </Section>
        <Section title="Social gallery">
          <Repeat name="social" items={h.social} title={(i) => `Tile ${i + 1}`} render={(s, i) => <>
            <ImageInput name={`social.${i}.imageUrl`} value={s?.imageUrl} /><LField label="Description (alt)" name={`social.${i}.alt`} value={s?.alt} />
            <Field label="Link (Instagram post URL)" name={`social.${i}.href`} defaultValue={s?.href ?? ""} /></>} />
        </Section>
        <Section title="Promotional banner">
          <div className="grid gap-4">
            <Check label="Show banner" name="promo.enabled" defaultChecked={h.promo.enabled} />
            <LField label="Title" name="promo.title" value={h.promo.title as L} /><LField label="Text" name="promo.body" value={h.promo.body as L} area />
            <Field label="Link" name="promo.href" defaultValue={h.promo.href} /><ImageInput name="promo.imageUrl" value={h.promo.imageUrl} />
          </div>
        </Section>
        <div className="sticky bottom-4 flex justify-end"><Submit className="btn-primary">Save homepage</Submit></div>
      </form>
    </>
  );
}
