import Link from "next/link";
import type { ReactNode, InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import type { L } from "@/lib/services/settings";

export function PageHeader({ title, intro, actions }: { title: string; intro?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
      <div><h1 className="font-serif text-3xl sm:text-4xl">{title}</h1>{intro && <div className="mt-2 max-w-3xl text-sm text-muted">{intro}</div>}</div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Flash({ sp }: { sp: { ok?: string; err?: string } }) {
  if (sp.err) return <p role="alert" className="notice-error mb-6">{sp.err}</p>;
  if (sp.ok) return <p role="status" className="notice-ok mb-6">{sp.ok}</p>;
  return null;
}

export function Section({ title, children, className = "", aside }: { title?: string; children: ReactNode; className?: string; aside?: ReactNode }) {
  return (
    <section className={`card p-5 sm:p-6 ${className}`}>
      {(title || aside) && <div className="mb-5 flex items-center justify-between gap-3">{title && <h2 className="font-serif text-2xl">{title}</h2>}{aside}</div>}
      {children}
    </section>
  );
}

type FieldProps = { label: string; help?: ReactNode; className?: string };
export function Field({ label, help, className = "", ...rest }: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  return <label className={`block ${className}`}><span className="label">{label}</span><input className="input" {...rest} />{help && <span className="help mt-1 block">{help}</span>}</label>;
}
export function Area({ label, help, className = "", ...rest }: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <label className={`block ${className}`}><span className="label">{label}</span><textarea className="input min-h-28" {...rest} />{help && <span className="help mt-1 block">{help}</span>}</label>;
}
export function Select({ label, help, className = "", options, ...rest }: FieldProps & SelectHTMLAttributes<HTMLSelectElement> & { options: (readonly [string, string])[] }) {
  return (
    <label className={`block ${className}`}><span className="label">{label}</span>
      <select className="input" {...rest}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      {help && <span className="help mt-1 block">{help}</span>}
    </label>
  );
}
export function Check({ label, name, defaultChecked, help, value }: { label: string; name: string; defaultChecked?: boolean; help?: ReactNode; value?: string }) {
  return <label className="flex items-start gap-3 text-sm"><input type="checkbox" name={name} value={value} defaultChecked={defaultChecked} className="checkbox mt-0.5" /><span>{label}{help && <span className="help block">{help}</span>}</span></label>;
}
/** Three inputs (EN/FR/AR) for a translatable string named `${name}.en` etc. */
export function LField({ label, name, value, area = false, required = false }: { label: string; name: string; value?: L | null; area?: boolean; required?: boolean }) {
  const langs = [["en", "English"], ["fr", "Français"], ["ar", "العربية"]] as const;
  return (
    <fieldset className="grid gap-3 md:grid-cols-3">
      <legend className="label mb-1">{label}</legend>
      {langs.map(([l, n]) => {
        const p = { name: `${name}.${l}`, defaultValue: value?.[l] ?? "", "aria-label": `${label} — ${n}`, placeholder: n, dir: l === "ar" ? "rtl" : "ltr", required: required && l === "en", className: area ? "input min-h-24" : "input" };
        return area ? <textarea key={l} {...p} /> : <input key={l} {...p} />;
      })}
    </fieldset>
  );
}

export function Table({ head, children, empty }: { head: ReactNode[]; children: ReactNode; empty?: boolean }) {
  return (
    <div className="overflow-x-auto rounded-sm border border-line bg-white">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="bg-ivory"><tr>{head.map((h, i) => <th key={i} className="px-4 py-3 text-start text-xs font-medium uppercase tracking-[0.1em] text-muted">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
      {empty && <p className="p-8 text-center text-sm text-muted">Nothing here yet.</p>}
    </div>
  );
}
export const Td = ({ children, className = "" }: { children?: ReactNode; className?: string }) => <td className={`px-4 py-3 align-top ${className}`}>{children}</td>;

export function Pager({ page, pages, href }: { page: number; pages: number; href: (p: number) => string }) {
  if (pages <= 1) return null;
  return (
    <nav className="mt-6 flex items-center justify-between text-sm" aria-label="Pagination">
      {page > 1 ? <Link className="btn-outline btn-sm" href={href(page - 1)}>Previous</Link> : <span />}
      <span className="text-muted">Page {page} of {pages}</span>
      {page < pages ? <Link className="btn-outline btn-sm" href={href(page + 1)}>Next</Link> : <span />}
    </nav>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return <div className="card p-5"><p className="text-xs uppercase tracking-[0.12em] text-muted">{label}</p><p className="mt-2 font-serif text-3xl">{value}</p>{hint && <p className="mt-1 text-xs text-muted">{hint}</p>}</div>;
}

export function Pill({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "ok" | "warn" | "bad" }) {
  const c = { neutral: "bg-sand text-charcoal", ok: "bg-primary text-on-primary", warn: "bg-gold/25 text-charcoal", bad: "bg-accent text-white" }[tone];
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wider ${c}`}>{children}</span>;
}

export type SP = Promise<Record<string, string | string[] | undefined>>;
export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
