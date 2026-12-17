import type { ReactNode } from "react";
import { Check, Field, Section } from "./ui";
import { Submit } from "./client";

type T = { locale: string; name: string; description: string | null; seoTitle: string | null; seoDescription: string | null };
type Item = { id: string; slug: string; imageUrl: string | null; sortOrder: number; isPublished: boolean; translations: T[] };
const LANGS = [["en", "English"], ["fr", "Français"], ["ar", "العربية"]] as const;

export function TaxonomyForm({ item, action, extra, title }: { item?: Item; action: (fd: FormData) => Promise<void>; extra?: ReactNode; title: string }) {
  const t = (l: string) => item?.translations.find((x) => x.locale === l);
  return (
    <Section title={title}>
      <form action={action} className="grid gap-5">
        {item && <input type="hidden" name="id" value={item.id} />}
        <div className="grid gap-4 md:grid-cols-3">
          {LANGS.map(([l, label]) => (
            <fieldset key={l} className="grid gap-3" dir={l === "ar" ? "rtl" : "ltr"}>
              <legend className="label">{label}</legend>
              <input name={`${l}.name`} defaultValue={t(l)?.name ?? ""} placeholder="Name" aria-label={`Name ${label}`} className="input" required={l === "en"} />
              <textarea name={`${l}.description`} defaultValue={t(l)?.description ?? ""} placeholder="Introduction (shown on the listing page)" aria-label={`Description ${label}`} className="input min-h-24" />
              <input name={`${l}.seoTitle`} defaultValue={t(l)?.seoTitle ?? ""} placeholder="SEO title" aria-label={`SEO title ${label}`} className="input" maxLength={70} />
              <input name={`${l}.seoDescription`} defaultValue={t(l)?.seoDescription ?? ""} placeholder="SEO description" aria-label={`SEO description ${label}`} className="input" maxLength={170} />
            </fieldset>
          ))}
        </div>
        <div className="grid gap-4 md:grid-cols-4">
          <Field label="Slug" name="slug" defaultValue={item?.slug ?? ""} help="Empty = from English name" />
          {extra}
          <Field label="Sort order" name="sortOrder" type="number" defaultValue={item?.sortOrder ?? 0} />
          <div className="pt-6"><Check label="Published" name="isPublished" defaultChecked={item?.isPublished ?? true} /></div>
          <Field label="Image URL" name="imageUrl" defaultValue={item?.imageUrl ?? ""} className="md:col-span-2" />
          <label className="md:col-span-2"><span className="label">…or upload image</span><input type="file" name="image" accept="image/jpeg,image/png,image/webp,image/avif" className="input" /></label>
        </div>
        <div><Submit className="btn-primary btn-sm">{item ? "Save" : "Create"}</Submit></div>
      </form>
    </Section>
  );
}
