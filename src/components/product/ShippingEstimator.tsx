"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { useShop } from "@/components/layout/ShopProvider";
import { fmt, lp } from "@/lib/i18n/config";
import { estimateShippingAction, type EstimateResult } from "@/app/actions/product";
import { live } from "@/lib/live-action";

export function ShippingEstimator({ variantId, quantity, defaultCountry }: { variantId: string; quantity: number; defaultCountry?: string }) {
  const { dict, locale, price } = useShop();
  const { countries, countryName } = useShop();
  const [country, setCountry] = useState(defaultCountry ?? "");
  const [result, setResult] = useState<EstimateResult | null>(null);
  const [loading, setLoading] = useState(false);
  const run = async () => {
    if (!country) return;
    setLoading(true);
    setResult(await live("estimateShippingAction", estimateShippingAction)(variantId, quantity, country).catch(() => ({ status: "error" as const })));
    setLoading(false);
  };
  const cname = country ? countryName(country) : "";
  return (
    <details className="mt-8 border-y border-line py-5">
      <summary className="flex items-center gap-2 text-sm font-semibold"><Icon name="truck" size={18} />{dict.product.estimateShipping}</summary>
      <div className="mt-4 flex gap-2">
        <label className="flex-1">
          <span className="sr-only">{dict.product.destination}</span>
          <select className="input min-h-11" value={country} onChange={(e) => { setCountry(e.target.value); setResult(null); }}>
            <option value="">{dict.product.destination}</option>
            {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
          </select>
        </label>
        <button type="button" className="btn-outline btn-sm min-h-11" onClick={run} disabled={!country || loading}>{loading ? dict.common.loading : dict.product.estimate}</button>
      </div>
      {result && (
        <div className="mt-4 text-sm" aria-live="polite">
          {result.status === "ok" ? (
            <ul className="space-y-2">
              {result.options.map((o, i) => (
                <li key={i} className="flex justify-between gap-3">
                  <span>{o.name}{o.isDemo && <span className="badge-accent ms-2 align-middle">{dict.common.demo}</span>}{o.minDays != null && o.maxDays != null && <span className="block text-xs text-muted">{fmt(dict.checkout.deliveryDays, { min: o.minDays, max: o.maxDays })}</span>}</span>
                  <span>{o.price === 0 ? dict.checkout.free : price(o.price)}</span>
                </li>
              ))}
              <li className="pt-2 text-xs text-muted">{result.incoterm === "DDP" ? dict.checkout.dutiesIncluded : fmt(dict.checkout.dutiesNotIncludedBody, { country: cname })}</li>
            </ul>
          ) : result.status === "quote_required" || result.status === "no_rates" ? (
            <p className="text-muted">{fmt(dict.product.shippingQuoteNeeded, { country: cname })} <a className="link" href={lp(locale, "/contact")}>{dict.nav.contact}</a></p>
          ) : result.status === "restricted" || result.status === "no_zone" ? (
            <p className="text-muted">{dict.product.notShippable}</p>
          ) : <p className="text-danger">{dict.common.errorGeneric}</p>}
        </div>
      )}
    </details>
  );
}
