"use client";

import { useFormAction } from "@/components/ui/useFormAction";
import Link from "next/link";
import { lp } from "@/lib/i18n/config";
import type { FormState } from "@/app/actions/forms";
import { applyForTrade, requestTradeQuote } from "@/app/actions/trade";
import { BUSINESS_TYPES } from "@/lib/trade";
import { useShop } from "@/components/layout/ShopProvider";
import { Icon } from "@/components/ui/Icon";

type Defaults = { companyName?: string; businessType?: string; country?: string; vatNumber?: string | null; website?: string | null; phone?: string | null; projectInfo?: string | null };

/** B2B: trade account application (signed-in customers only; the server re-checks). */
export function TradeApplyForm({ defaults = {} }: { defaults?: Defaults }) {
  const { dict, locale, countries } = useShop();
  const t = dict.trade as Record<string, string>;
  const [state, action, pending] = useFormAction<FormState>("applyForTrade", applyForTrade, {});
  if (state.ok) return <p role="status" className="notice-ok">{state.message}</p>;
  const err = (k: string) => !!state.errors?.[k];
  return (
    <form {...action} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="locale" value={locale} />
      <div aria-hidden className="sr-only"><input name="website_hp" tabIndex={-1} autoComplete="off" /></div>
      <label><span className="label">{t.companyName}</span><input name="companyName" required minLength={2} maxLength={160} className="input" autoComplete="organization" defaultValue={defaults.companyName} aria-invalid={err("companyName")} /></label>
      <label><span className="label">{t.businessType}</span>
        <select name="businessType" required className="input" defaultValue={defaults.businessType ?? ""} aria-invalid={err("businessType")}>
          <option value="" disabled>—</option>
          {BUSINESS_TYPES.map((b) => <option key={b} value={b}>{t[`type_${b}`]}</option>)}
        </select>
      </label>
      <label><span className="label">{dict.product.country}</span>
        <select name="country" required className="input" defaultValue={defaults.country ?? ""} aria-invalid={err("country")}><option value="" disabled>—</option>{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select>
      </label>
      <label><span className="label">{t.vatNumber} <span className="text-muted">({dict.common.optional})</span></span><input name="vatNumber" maxLength={60} className="input" defaultValue={defaults.vatNumber ?? ""} /></label>
      <label><span className="label">{t.website} <span className="text-muted">({dict.common.optional})</span></span><input name="website" type="url" placeholder="https://" maxLength={200} className="input" autoComplete="url" defaultValue={defaults.website ?? ""} aria-invalid={err("website")} /></label>
      <label><span className="label">{t.phone} <span className="text-muted">({dict.common.optional})</span></span><input name="phone" type="tel" maxLength={40} className="input" autoComplete="tel" defaultValue={defaults.phone ?? ""} /></label>
      <label className="sm:col-span-2"><span className="label">{t.projectInfo} <span className="text-muted">({dict.common.optional})</span></span><textarea name="projectInfo" maxLength={3000} rows={4} className="input" defaultValue={defaults.projectInfo ?? ""} /></label>
      {state.message && <p className="field-error sm:col-span-2">{state.message}</p>}
      {state.errors && <p className="field-error sm:col-span-2">{dict.common.required}: {Object.keys(state.errors).map((k) => t[k] ?? k).join(", ")}</p>}
      <div className="sm:col-span-2"><button className="btn-primary" disabled={pending}><Icon name="arrowRight" size={16} className="flip-rtl" />{pending ? dict.common.loading : t.apply}</button></div>
    </form>
  );
}

/** B2B: project quote for one product (approved trade accounts only; the server re-checks). */
export function TradeQuoteForm({ productId, defaultCountry }: { productId: string; defaultCountry?: string }) {
  const { dict, locale, countries } = useShop();
  const t = dict.trade;
  const [state, action, pending] = useFormAction<FormState>("requestTradeQuote", requestTradeQuote, {});
  if (state.ok) return (
    <div role="status" className="notice-ok">
      <p>{state.message}</p>
      <Link href={lp(locale, "/account/quotes")} className="link-arrow mt-2 inline-flex text-sm">{dict.account.quotes}</Link>
    </div>
  );
  const err = (k: string) => !!state.errors?.[k];
  return (
    <form {...action} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="productId" value={productId} />
      <label><span className="label">{t.quantity}</span><input name="quantity" type="number" inputMode="numeric" min={1} max={100000} required defaultValue={2} className="input" aria-invalid={err("quantity")} /></label>
      <label><span className="label">{t.deadline} <span className="text-muted">({dict.common.optional})</span></span><input name="deadline" type="date" className="input" /></label>
      <label className="sm:col-span-2"><span className="label">{t.deliverTo}</span>
        <select name="country" required className="input" defaultValue={defaultCountry ?? ""} aria-invalid={err("country")}><option value="" disabled>—</option>{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select>
      </label>
      <label className="sm:col-span-2"><span className="label">{t.message}</span><textarea name="message" required minLength={10} maxLength={5000} rows={4} className="input" aria-invalid={err("message")} /></label>
      {state.message && <p className="field-error sm:col-span-2">{state.message}</p>}
      {state.errors && <p className="field-error sm:col-span-2">{dict.common.required}: {Object.keys(state.errors).join(", ")}</p>}
      <div className="sm:col-span-2"><button className="btn-primary" disabled={pending}><Icon name="mail" size={16} />{pending ? dict.common.loading : t.sendQuote}</button></div>
    </form>
  );
}
