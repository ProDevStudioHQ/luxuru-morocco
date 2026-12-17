"use client";

import { useActionState, useMemo } from "react";
import { submitQuote, type FormState } from "@/app/actions/forms";
import { useShop } from "@/components/layout/ShopProvider";

/** Bespoke/custom product quotation. `fields` are the configurable options defined per product. */
export function QuoteForm({ productId, fields, type = "CUSTOM_PRODUCT" }: { productId?: string; fields: { name: string; choices?: string[] }[]; type?: "CUSTOM_PRODUCT" | "SHIPPING" }) {
  const { dict, locale } = useShop();
  const [state, action, pending] = useActionState<FormState, FormData>(submitQuote, {});
  const { countries, countryName } = useShop();
  if (state.ok) return <p role="status" className="notice-ok">{state.message}</p>;
  const err = (k: string) => state.errors?.[k];
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="type" value={type} />
      {productId && <input type="hidden" name="productId" value={productId} />}
      <div aria-hidden className="sr-only"><input name="website" tabIndex={-1} autoComplete="off" /></div>
      <label><span className="label">{dict.common.name}</span><input name="name" required className="input" autoComplete="name" aria-invalid={!!err("name")} /></label>
      <label><span className="label">{dict.common.email}</span><input name="email" type="email" required className="input" autoComplete="email" aria-invalid={!!err("email")} /></label>
      <label><span className="label">{dict.common.phone} <span className="text-muted">({dict.common.optional})</span></span><input name="phone" type="tel" className="input" autoComplete="tel" /></label>
      <label><span className="label">{dict.product.country}</span>
        <select name="country" required className="input" aria-invalid={!!err("country")} defaultValue=""><option value="" disabled>—</option>{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select>
      </label>
      {fields.map((f) => (
        <label key={f.name}><span className="label">{f.name}</span>
          {f.choices?.length ? <select name={`opt_${f.name}`} className="input"><option value="">—</option>{f.choices.map((c) => <option key={c}>{c}</option>)}</select> : <input name={`opt_${f.name}`} className="input" />}
        </label>
      ))}
      <label className="sm:col-span-2"><span className="label">{dict.common.message}</span><textarea name="message" required minLength={10} className="input" aria-invalid={!!err("message")} /></label>
      {state.message && <p className="field-error sm:col-span-2">{state.message}</p>}
      {state.errors && <p className="field-error sm:col-span-2">{dict.common.required}: {Object.keys(state.errors).join(", ")}</p>}
      <div className="sm:col-span-2"><button className="btn-primary" disabled={pending}>{pending ? dict.common.loading : dict.common.submit}</button></div>
    </form>
  );
}
