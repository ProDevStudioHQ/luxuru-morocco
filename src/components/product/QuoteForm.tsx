"use client";

import { useState, type FormEvent } from "react";
import { useFormAction } from "@/components/ui/useFormAction";
import { submitQuote, type FormState } from "@/app/actions/forms";
import { useShop } from "@/components/layout/ShopProvider";

/** Bespoke/custom product quotation. `fields` are the configurable options defined per product. */
export function QuoteForm({ productId, fields, type = "CUSTOM_PRODUCT", sizes }: { productId?: string; /** Ask for a custom size: which dimensions to offer. */ sizes?: ("Width" | "Depth" | "Height" | "Diameter")[]; fields: { name: string; choices?: string[] }[]; type?: "CUSTOM_PRODUCT" | "SHIPPING" }) {
  const { dict, locale } = useShop();
  const [state, action, pending] = useFormAction<FormState>("submitQuote", submitQuote, {});
  const { countries, countryName } = useShop();
  const [noSize, setNoSize] = useState(false);
  if (state.ok) return <p role="status" className="notice-ok">{state.message}</p>;
  const checkSizes = (e: FormEvent<HTMLFormElement>) => {
    if (!sizes) return;
    // Checked here too, so a forgotten size does not clear the rest of the form.
    const fd = new FormData(e.currentTarget);
    const missing = !sizes.some((k) => fd.get(`opt_${k} (cm)`));
    setNoSize(missing);
    if (missing) { e.preventDefault(); e.currentTarget.querySelector<HTMLInputElement>(`[name="opt_${sizes[0]} (cm)"]`)?.focus(); }
  };
  const err = (k: string) => state.errors?.[k];
  return (
    <form {...action} onSubmit={(e) => { checkSizes(e); action.onSubmit(e); }} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="type" value={type} />
      {productId && <input type="hidden" name="productId" value={productId} />}
      {sizes && <input type="hidden" name="customSize" value="1" />}
      {sizes && (
        <div className="grid grid-cols-2 gap-4 sm:col-span-2 sm:grid-cols-3">
          {sizes.map((k) => <label key={k}><span className="label">{dict.product[`size${k}`]}</span><input name={`opt_${k} (cm)`} type="number" inputMode="decimal" min={1} max={1000} step={0.1} className="input" /></label>)}
          {noSize && <p role="alert" className="field-error col-span-full">{dict.product.sizeNeeded}</p>}
        </div>
      )}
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
      <label className="sm:col-span-2"><span className="label">{sizes ? <>{dict.product.messageOptional} <span className="text-muted">({dict.common.optional})</span></> : dict.common.message}</span><textarea name="message" required={!sizes} minLength={sizes ? undefined : 10} maxLength={4000} className="input" aria-invalid={!!err("message")} /></label>
      {state.message && <p className="field-error sm:col-span-2">{state.message}</p>}
      {state.errors && <p className="field-error sm:col-span-2">{dict.common.required}: {Object.keys(state.errors).join(", ")}</p>}
      <div className="sm:col-span-2"><button className="btn-primary" disabled={pending}>{pending ? dict.common.loading : dict.common.submit}</button></div>
    </form>
  );
}
