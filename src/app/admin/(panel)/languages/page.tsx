import Link from "next/link";
import { db } from "@/lib/db";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { baseDictionary, flattenDictionary } from "@/lib/i18n";
import { Flash, PageHeader, Pill, one, type SP } from "@/components/admin/ui";
import { Submit } from "@/components/admin/client";
import { saveTranslation } from "../../_actions/cms";

export const metadata = { title: "Languages" };

export default async function Languages({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const locale: Locale = isLocale(one(sp.locale)) ? (one(sp.locale) as Locale) : "en";
  const all = flattenDictionary(baseDictionary(locale));
  const en = flattenDictionary(baseDictionary("en"));
  const sections = [...new Set(Object.keys(all).map((k) => k.split(".")[0]))];
  const q = one(sp.q).toLowerCase().trim();
  const section = sections.includes(one(sp.section)) ? one(sp.section) : q ? "" : "home";
  const overrides = new Map((await db.translation.findMany({ where: { locale } })).map((t) => [t.key, t.value]));
  const keys = Object.keys(all).filter((k) => (!section || k.startsWith(`${section}.`)) && (!q || k.toLowerCase().includes(q) || all[k].toLowerCase().includes(q) || (overrides.get(k) ?? "").toLowerCase().includes(q)));
  const self = `/admin/languages?${new URLSearchParams({ locale, ...(section && { section }), ...(q && { q }) })}`;

  return (
    <>
      <PageHeader title="Languages" intro="Interface text in English, French and Arabic. Overrides replace the bundled text without a code change; clear a field to restore the default. Product, category and page content is translated in its own editor." />
      <Flash sp={{ ok: one(sp.ok), err: one(sp.err) }} />
      <nav className="mb-4 flex gap-2" aria-label="Language">
        {(["en", "fr", "ar"] as const).map((l) => <Link key={l} href={`/admin/languages?locale=${l}&section=${section}`} className={`btn-sm ${l === locale ? "btn-primary" : "btn-outline"}`}>{l === "en" ? "English" : l === "fr" ? "Français" : "العربية"}</Link>)}
        <span className="ms-auto self-center text-sm text-muted">{overrides.size} override(s)</span>
      </nav>
      <form className="mb-6 flex flex-wrap gap-3" role="search">
        <input type="hidden" name="locale" value={locale} />
        <select name="section" defaultValue={section} className="input w-auto" aria-label="Section"><option value="">All sections</option>{sections.map((s) => <option key={s}>{s}</option>)}</select>
        <input name="q" defaultValue={q} placeholder="Search key or text" className="input max-w-xs" aria-label="Search" />
        <button className="btn-outline btn-sm">Filter</button>
      </form>
      <div className="divide-y divide-line rounded-sm border border-line bg-white">
        {keys.slice(0, 200).map((k) => (
          <form key={k} action={saveTranslation} className="grid gap-3 p-4 md:grid-cols-[220px_1fr_auto] md:items-start">
            <input type="hidden" name="locale" value={locale} /><input type="hidden" name="key" value={k} /><input type="hidden" name="back" value={self} />
            <div className="text-xs"><code className="break-all">{k}</code>{overrides.has(k) && <div className="mt-1"><Pill tone="warn">Overridden</Pill></div>}
              {locale !== "en" && <p className="mt-2 text-muted">EN: {en[k]}</p>}</div>
            <textarea name="value" defaultValue={overrides.get(k) ?? all[k]} dir={locale === "ar" ? "rtl" : "ltr"} rows={Math.min(5, Math.ceil(all[k].length / 80) + 1)} className="input text-sm" aria-label={k} />
            <Submit className="btn-outline btn-sm">Save</Submit>
          </form>
        ))}
        {keys.length > 200 && <p className="p-4 text-sm text-muted">Showing 200 of {keys.length}. Narrow the filter.</p>}
        {!keys.length && <p className="p-6 text-sm text-muted">No matching text.</p>}
      </div>
    </>
  );
}
