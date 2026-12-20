"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { useShop } from "@/components/layout/ShopProvider";
import { Icon } from "@/components/ui/Icon";
import { addressRule } from "@/lib/countries";
import { fmt, intlLocale, lp } from "@/lib/i18n/config";
import { formatMoney } from "@/lib/money";
import { placeOrderAction, quoteCheckoutAction, requestShippingQuoteAction, saveCheckoutContactAction } from "@/app/actions/checkout";
import { live } from "@/lib/live-action";
import type { CheckoutQuote } from "@/lib/services/checkout";
import { track } from "@/lib/analytics-client";

type Address = { firstName: string; lastName: string; company: string; line1: string; line2: string; city: string; region: string; postalCode: string; country: string; phone: string };
const emptyAddress = (country = ""): Address => ({ firstName: "", lastName: "", company: "", line1: "", line2: "", city: "", region: "", postalCode: "", country, phone: "" });
type Step = 1 | 2 | 3 | 4 | 5;

export function CheckoutView({ initialQuote, user, savedAddresses, defaultCountry }: {
  initialQuote: CheckoutQuote; user: { email: string; firstName: string | null; lastName: string | null } | null;
  savedAddresses: (Address & { id: string; isDefault: boolean })[]; defaultCountry?: string;
}) {
  const { dict, locale, price, money } = useShop();
  const c = dict.checkout;
  const [step, setStep] = useState<Step>(1);
  const [quote, setQuote] = useState(initialQuote);
  const [email, setEmail] = useState(user?.email ?? "");
  const [marketing, setMarketing] = useState(false);
  const [reminder, setReminder] = useState(false);
  const def = savedAddresses.find((a) => a.isDefault) ?? savedAddresses[0];
  const [addr, setAddr] = useState<Address>(def ? { ...def } : { ...emptyAddress(defaultCountry ?? ""), firstName: user?.firstName ?? "", lastName: user?.lastName ?? "" });
  const [saveAddress, setSaveAddress] = useState(false);
  const [rateId, setRateId] = useState<string | null>(null);
  const [provider, setProvider] = useState<string | null>(null);
  const [terms, setTerms] = useState(false);
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [postForm, setPostForm] = useState<{ action: string; fields: Record<string, string> } | null>(null);
  const [quoteSent, setQuoteSent] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { countries, countryName } = useShop();
  const rule = addressRule(addr.country);

  useEffect(() => { track("checkout_started", { meta: { items: initialQuote.lines.length } }); }, [initialQuote.lines.length]);
  useEffect(() => { headingRef.current?.focus(); }, [step]);
  useEffect(() => { if (postForm) formRef.current?.submit(); }, [postForm]);

  const refresh = async (over: Partial<{ rateId: string | null }> = {}) => {
    setLoading(true);
    const q = await live("quoteCheckoutAction", quoteCheckoutAction)(locale, { country: addr.country, region: addr.region, postalCode: addr.postalCode, city: addr.city, rateId: (over.rateId ?? rateId) ?? undefined }).catch(() => null);
    setLoading(false);
    if (!q) { setBanner(dict.common.errorGeneric); return null; }
    setQuote(q);
    return q;
  };

  const go = (s: Step) => { setErrors({}); setBanner(null); setStep(s); window.scrollTo({ top: 0, behavior: "smooth" }); };

  const validateInfo = () => {
    if (!/^\S+@\S+\.\S+$/.test(email)) { setErrors({ email: c.emailRequired }); return false; }
    return true;
  };
  const validateAddr = () => {
    const e: Record<string, string> = {};
    (["firstName", "lastName", "line1", "city", "country", "phone"] as const).forEach((k) => { if (!addr[k].trim()) e[k] = dict.common.required; });
    if (rule.postalRequired && !addr.postalCode.trim()) e.postalCode = dict.common.required;
    if (addr.postalCode && rule.postalPattern && !rule.postalPattern.test(addr.postalCode.trim())) e.postalCode = `${c.postalCode} ✕`;
    if (rule.regionRequired && !addr.region.trim()) e.region = dict.common.required;
    if (addr.phone && !/^\+?[\d\s().-]{7,20}$/.test(addr.phone)) e.phone = c.phone;
    else if (addr.phone && !addr.phone.trim().startsWith("+") && !addr.phone.trim().startsWith("00")) e.phone = c.phone;
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submitAddress = async () => {
    if (!validateAddr()) return;
    const q = await refresh({ rateId: null });
    if (!q) return;
    setRateId(q.selectedRateId);
    go(3);
  };
  const chooseRate = async (id: string) => { setRateId(id); await refresh({ rateId: id }); };

  const place = async () => {
    if (!terms) { setErrors({ terms: c.termsRequired }); return; }
    const pay = quote.payments.find((p) => p.id === provider);
    if (!pay || !rateId) return;
    setLoading(true); setBanner(null);
    const r = await live("placeOrderAction", placeOrderAction)(locale, {
      email, marketing, shipping: { ...addr, company: addr.company || undefined, line2: addr.line2 || undefined, region: addr.region || undefined, postalCode: addr.postalCode || undefined },
      billingSame: true, rateId, provider: pay.id, expectedChargeAmount: pay.chargeAmount, expectedChargeCurrency: pay.chargeCurrency,
      acceptTerms: true, note: note || undefined, saveAddress,
    }).catch(() => null);
    if (!r) { setLoading(false); setBanner(dict.common.errorGeneric); return; }
    if (r.ok) {
      setBanner(c.redirecting);
      if (r.kind === "redirect") window.location.href = r.url;
      else setPostForm({ action: r.action, fields: r.fields });
      return;
    }
    setLoading(false);
    if (r.quote) setQuote(r.quote);
    setBanner(r.error === "totals_changed" ? c.stockChanged : r.error === "stock" ? c.stockChanged : r.error === "rate_limited" ? dict.common.tooManyRequests : r.error === "empty" ? c.empty : dict.common.errorGeneric);
  };

  if (!quote.lines.length) {
    return (
      <div className="container-narrow py-32 text-center">
        <h1 className="h1">{c.title}</h1>
        <p className="mt-4 text-muted">{c.empty}</p>
        <Link href={lp(locale, "/shop")} className="btn-primary mt-8">{dict.cart.continueShopping}</Link>
      </div>
    );
  }

  const field = (k: keyof Address, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block">
      <span className="label">{label}{props.required === false && <span className="text-muted"> ({dict.common.optional})</span>}</span>
      <input className="input" value={addr[k]} onChange={(e) => setAddr({ ...addr, [k]: e.target.value })} aria-invalid={!!errors[k]} aria-describedby={errors[k] ? `err-${k}` : undefined} {...props} required={props.required !== false} />
      {errors[k] && <p id={`err-${k}`} className="field-error">{errors[k]}</p>}
    </label>
  );

  const steps: [Step, string][] = [[1, c.steps.info], [2, c.steps.address], [3, c.steps.method], [4, c.steps.duties], [5, c.steps.payment]];
  const cname = addr.country ? countryName(addr.country) : "";
  const selectedPay = quote.payments.find((p) => p.id === provider);
  const chargeFmt = (p: { chargeAmount: number; chargeCurrency: string }) => formatMoney(p.chargeAmount, p.chargeCurrency, intlLocale(locale));
  const dateFmt = (iso: string | null) => (iso ? new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso)) : "—");

  return (
    <div className="container-lm py-10 sm:py-14">
      <div className="flex items-center justify-between">
        <h1 className="h2">{c.title}</h1>
        <p className="flex items-center gap-2 text-[0.8125rem] font-medium text-muted"><Icon name="lock" size={14} />{c.secure}</p>
      </div>
      <ol className="scrollbar-none mt-8 flex gap-6 overflow-x-auto border-b border-line text-sm font-medium" aria-label="Checkout steps">
        {steps.map(([n, label]) => (
          <li key={n} className={`-mb-px shrink-0 border-b py-3 ${step === n ? "border-ink text-ink" : step > n ? "border-transparent text-primary-ink" : "border-transparent text-muted"}`} aria-current={step === n ? "step" : undefined}>
            {step > n ? <button type="button" className="inline-flex items-center gap-1.5" onClick={() => go(n)}><Icon name="check" size={12} />{label}</button> : <span>{n}. {label}</span>}
          </li>
        ))}
      </ol>

      <div className="mt-10 grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-7">
          {banner && <p className="notice-warn mb-6" role="alert">{banner}</p>}
          {quote.stockIssue && <p className="notice-error mb-6" role="alert">{c.stockChanged} <Link href={lp(locale, "/cart")} className="link">{dict.cart.viewBag}</Link></p>}

          {step === 1 && (
            <section aria-labelledby="s1">
              <h2 id="s1" ref={headingRef} tabIndex={-1} className="font-serif text-3xl focus:outline-none">{c.contact}</h2>
              {!user && <p className="mt-2 text-sm text-muted">{c.haveAccount} <Link href={`${lp(locale, "/account/login")}?next=${encodeURIComponent(lp(locale, "/checkout"))}`} className="link">{c.signIn}</Link> · {c.guest}</p>}
              <label className="mt-6 block"><span className="label">{dict.common.email}</span>
                <input type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required aria-invalid={!!errors.email} />
                {errors.email && <p className="field-error">{errors.email}</p>}
              </label>
              <label className="mt-4 flex items-center gap-3 text-sm"><input type="checkbox" className="checkbox" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} />{c.marketing}</label>
              <label className="mt-3 flex items-center gap-3 text-sm"><input type="checkbox" className="checkbox" checked={reminder} onChange={(e) => setReminder(e.target.checked)} />{c.cartReminder}</label>
              <button type="button" className="btn-primary mt-8 w-full sm:w-auto" onClick={() => { if (validateInfo()) { live("saveCheckoutContactAction", saveCheckoutContactAction)(email, reminder).catch(() => {}); go(2); } }}>{dict.common.continue}</button>
            </section>
          )}

          {step === 2 && (
            <section aria-labelledby="s2">
              <h2 id="s2" ref={headingRef} tabIndex={-1} className="font-serif text-3xl focus:outline-none">{c.steps.address}</h2>
              {savedAddresses.length > 0 && (
                <div className="mt-6 flex flex-wrap gap-2">
                  {savedAddresses.map((a) => (
                    <button key={a.id} type="button" className="btn-outline btn-sm" onClick={() => setAddr({ ...emptyAddress(), ...a })}>{a.line1}, {a.city}</button>
                  ))}
                </div>
              )}
              <form className="mt-6 grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); submitAddress(); }} noValidate>
                <label className="block sm:col-span-2"><span className="label">{c.country}</span>
                  <select className="input" value={addr.country} onChange={(e) => setAddr({ ...addr, country: e.target.value, region: "", postalCode: "" })} required autoComplete="country" aria-invalid={!!errors.country}>
                    <option value="">—</option>{countries.map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}
                  </select>
                  {errors.country && <p className="field-error">{errors.country}</p>}
                </label>
                {field("firstName", c.firstName, { autoComplete: "given-name" })}
                {field("lastName", c.lastName, { autoComplete: "family-name" })}
                <div className="sm:col-span-2">{field("company", c.company, { autoComplete: "organization", required: false })}</div>
                <div className="sm:col-span-2">{field("line1", c.address1, { autoComplete: "address-line1" })}</div>
                <div className="sm:col-span-2">{field("line2", c.address2, { autoComplete: "address-line2", required: false })}</div>
                {field("city", c.city, { autoComplete: "address-level2" })}
                {field("region", rule.regionLabel ?? c.region, { autoComplete: "address-level1", required: !!rule.regionRequired })}
                {field("postalCode", rule.postalLabel ?? c.postalCode, { autoComplete: "postal-code", required: rule.postalRequired, dir: "ltr" })}
                {field("phone", c.phone, { type: "tel", autoComplete: "tel", placeholder: "+33 6 12 34 56 78", dir: "ltr" })}
                {user && <label className="flex items-center gap-3 text-sm sm:col-span-2"><input type="checkbox" className="checkbox" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} />{c.saveAddress}</label>}
                <div className="flex gap-3 sm:col-span-2">
                  <button type="button" className="btn-outline" onClick={() => go(1)}>{dict.common.back}</button>
                  <button type="submit" className="btn-primary flex-1 sm:flex-none" disabled={loading}>{loading ? dict.common.loading : dict.common.continue}</button>
                </div>
              </form>
            </section>
          )}

          {step === 3 && (
            <section aria-labelledby="s3">
              <h2 id="s3" ref={headingRef} tabIndex={-1} className="font-serif text-3xl focus:outline-none">{c.steps.method}</h2>
              <p className="mt-2 text-sm text-muted">{addr.line1}, {addr.city} · {cname} <button type="button" className="link ms-2" onClick={() => go(2)}>{c.edit}</button></p>
              {quote.shippingStatus === "ok" ? (
                <fieldset className="mt-6 space-y-3">
                  <legend className="sr-only">{c.steps.method}</legend>
                  {quote.shippingOptions.map((o) => (
                    <label key={o.rateId} className={`flex cursor-pointer items-center gap-4 rounded-xs border p-5 transition-colors ${rateId === o.rateId ? "border-charcoal bg-surface" : "border-line hover:border-charcoal/50"}`}>
                      <input type="radio" name="rate" className="checkbox" checked={rateId === o.rateId} onChange={() => chooseRate(o.rateId)} />
                      <span className="flex-1">
                        <span className="block text-[0.9375rem]">{o.name}{o.isDemo && <span className="badge-accent ms-2 align-middle">{dict.common.demo}</span>}</span>
                        <span className="block text-xs text-muted">{o.minDays != null && o.maxDays != null ? fmt(c.deliveryDays, { min: o.minDays, max: o.maxDays }) : ""}{o.insured ? ` · ${c.insurance}` : ""}</span>
                      </span>
                      <span>{o.price === 0 ? c.free : price(o.price)}</span>
                    </label>
                  ))}
                </fieldset>
              ) : quote.shippingStatus === "quote_required" || quote.shippingStatus === "no_rates" ? (
                <div className="mt-6 space-y-4">
                  <p className="notice">{quote.shippingStatus === "quote_required" ? c.quoteRequired : c.noMethods}</p>
                  {quoteSent ? <p className="notice-ok">{dict.product.quoteSent}</p> : (
                    <button type="button" className="btn-accent" onClick={async () => { const r = await live("requestShippingQuoteAction", requestShippingQuoteAction)(locale, { email, name: `${addr.firstName} ${addr.lastName}`, phone: addr.phone, country: addr.country }).catch(() => ({ ok: false })); setQuoteSent(r.ok); if (!r.ok) setBanner(dict.common.errorGeneric); }}>{c.requestShippingQuote}</button>
                  )}
                </div>
              ) : (
                <p className="notice-error mt-6">{c.restricted}</p>
              )}
              <div className="mt-8 flex gap-3">
                <button type="button" className="btn-outline" onClick={() => go(2)}>{dict.common.back}</button>
                <button type="button" className="btn-primary" disabled={!rateId || loading || quote.shippingStatus !== "ok"} onClick={() => go(4)}>{dict.common.continue}</button>
              </div>
            </section>
          )}

          {step === 4 && quote.tax && (
            <section aria-labelledby="s4">
              <h2 id="s4" ref={headingRef} tabIndex={-1} className="font-serif text-3xl focus:outline-none">{c.steps.duties}</h2>
              <div className="mt-6 card p-6">
                {quote.tax.disclosure === "ddp" ? (
                  <>
                    <p className="font-medium">{c.dutiesIncluded}</p>
                    <p className="mt-2 text-sm text-muted">{c.dutiesIncludedBody}</p>
                  </>
                ) : quote.tax.disclosure === "domestic" ? (
                  <p className="text-sm text-muted">{quote.tax.collected.length ? dict.cart.taxes : c.dutiesUnknown}</p>
                ) : (
                  <>
                    <p className="font-medium">{c.dutiesNotIncluded}</p>
                    <p className="mt-2 text-sm text-muted">{fmt(c.dutiesNotIncludedBody, { country: cname })}</p>
                  </>
                )}
                {!quote.tax.calculable && quote.tax.disclosure !== "domestic" && <p className="notice-warn mt-4 text-sm">{c.dutiesUnknown}</p>}
                {quote.tax.collected.length > 0 && (
                  <dl className="mt-5 space-y-2 border-t border-line pt-4 text-sm">
                    {quote.tax.collected.map((l, i) => <div key={i} className="flex justify-between"><dt>{fmt(c.taxLine, { name: l.name, rate: l.ratePercent })}</dt><dd>{price(l.amount)}</dd></div>)}
                  </dl>
                )}
                {quote.tax.estimatedOnDelivery.length > 0 && (
                  <dl className="mt-5 space-y-2 border-t border-line pt-4 text-sm text-muted">
                    {quote.tax.estimatedOnDelivery.map((l, i) => <div key={i} className="flex justify-between"><dt>≈ {fmt(c.taxLine, { name: l.name, rate: l.ratePercent })}</dt><dd>{price(l.amount)}</dd></div>)}
                  </dl>
                )}
              </div>
              <p className="mt-4 text-xs text-muted"><Link href={lp(locale, "/pages/customs")} className="link">{dict.footer.customs}</Link></p>
              <div className="mt-8 flex gap-3">
                <button type="button" className="btn-outline" onClick={() => go(3)}>{dict.common.back}</button>
                <button type="button" className="btn-primary" onClick={() => go(5)}>{dict.common.continue}</button>
              </div>
            </section>
          )}

          {step === 5 && (
            <section aria-labelledby="s5">
              <h2 id="s5" ref={headingRef} tabIndex={-1} className="font-serif text-3xl focus:outline-none">{c.paymentMethod}</h2>
              {quote.payments.length === 0 ? (
                <p className="notice-warn mt-6">{c.noPaymentMethods} <Link href={lp(locale, "/contact")} className="link">{dict.nav.contact}</Link></p>
              ) : (
                <fieldset className="mt-6 space-y-3">
                  <legend className="sr-only">{c.paymentMethod}</legend>
                  {quote.payments.map((p) => (
                    <label key={p.id} className={`flex items-start gap-4 rounded-xs border p-5 ${!p.available ? "opacity-50" : "cursor-pointer"} ${provider === p.id ? "border-charcoal bg-surface" : "border-line"}`}>
                      <input type="radio" name="provider" className="checkbox mt-1" disabled={!p.available} checked={provider === p.id} onChange={() => setProvider(p.id)} />
                      <span className="flex-1">
                        <span className="block">{p.label}</span>
                        {p.available && <span className="mt-1 block text-xs text-muted">{fmt(c.chargeDisclosure, { amount: chargeFmt(p), currency: p.chargeCurrency })}</span>}
                      </span>
                    </label>
                  ))}
                </fieldset>
              )}
              {selectedPay && (
                <div className="mt-6 notice text-sm">
                  <p className="font-medium">{fmt(c.chargeDisclosure, { amount: chargeFmt(selectedPay), currency: selectedPay.chargeCurrency })}</p>
                  {selectedPay.chargeCurrency !== money.base && <p className="mt-1 text-xs text-muted">{fmt(c.rateDisclosure, { base: money.base, rate: selectedPay.rate.toFixed(4), currency: selectedPay.chargeCurrency, date: dateFmt(selectedPay.rateAt) })}</p>}
                </div>
              )}
              <label className="mt-6 block"><span className="label">{c.note} <span className="text-muted">({dict.common.optional})</span></span><textarea className="input min-h-20" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} /></label>
              <label className="mt-5 flex items-start gap-3 text-sm">
                <input type="checkbox" className="checkbox mt-0.5" checked={terms} onChange={(e) => setTerms(e.target.checked)} aria-invalid={!!errors.terms} />
                <span>{c.agreeTerms} <Link href={lp(locale, "/pages/terms")} className="link" target="_blank">{dict.footer.terms}</Link> · <Link href={lp(locale, "/pages/returns")} className="link" target="_blank">{dict.footer.returns}</Link></span>
              </label>
              {errors.terms && <p className="field-error">{errors.terms}</p>}
              <div className="mt-8 flex gap-3">
                <button type="button" className="btn-outline" onClick={() => go(4)}>{dict.common.back}</button>
                <button type="button" className="btn-primary flex-1" disabled={!provider || loading || quote.stockIssue} onClick={place}><Icon name="lock" size={14} />{loading ? c.processing : c.placeOrder}</button>
              </div>
            </section>
          )}
        </div>

        {/* Summary */}
        <aside className="lg:col-span-5" aria-label={c.summary}>
          <div className="card p-6 lg:sticky lg:top-28">
            <h2 className="font-serif text-2xl">{c.summary}</h2>
            <ul className="mt-5 divide-y divide-line">
              {quote.lines.map((l) => (
                <li key={l.id} className="flex gap-4 py-4">
                  <div className="frame relative aspect-[var(--card-ratio)] w-16 shrink-0">
                    {l.imageUrl && <Image src={l.imageUrl} alt={l.imageAlt} fill sizes="64px" className="object-cover" />}
                    <span className="absolute -end-2 -top-2 flex size-5 items-center justify-center rounded-full bg-ink text-[0.625rem] text-surface">{l.quantity}</span>
                  </div>
                  <div className="flex-1 text-sm"><p>{l.name}</p>{Object.keys(l.options).length > 0 && <p className="text-xs text-muted">{Object.values(l.options).join(" · ")}</p>}</div>
                  <p className="text-sm">{price(l.lineTotal)}</p>
                </li>
              ))}
            </ul>
            <dl className="mt-4 space-y-2.5 border-t border-line pt-4 text-sm">
              <div className="flex justify-between"><dt>{dict.cart.subtotal}</dt><dd>{price(quote.subtotal)}</dd></div>
              {quote.discount > 0 && <div className="flex justify-between text-success"><dt>{`${dict.cart.discount} (${quote.coupon})`}</dt><dd>{`−${price(quote.discount)}`}</dd></div>}
              <div className="flex justify-between"><dt>{dict.cart.shipping}</dt><dd>{quote.shipping === null ? <span className="text-muted">{dict.cart.calculatedAtCheckout}</span> : quote.shipping === 0 ? c.free : price(quote.shipping)}</dd></div>
              {quote.taxTotal + quote.dutiesTotal > 0 && <div className="flex justify-between"><dt>{dict.cart.taxes}</dt><dd>{price(quote.taxTotal + quote.dutiesTotal)}</dd></div>}
              <div className="flex justify-between border-t border-line pt-3 text-base font-medium"><dt>{dict.cart.total}</dt><dd>{price(quote.total)}</dd></div>
            </dl>
            {selectedPay && selectedPay.chargeCurrency !== money.code && <p className="mt-3 text-xs text-muted">{fmt(c.chargeDisclosure, { amount: chargeFmt(selectedPay), currency: selectedPay.chargeCurrency })}</p>}
            {money.code !== money.base && <p className="mt-3 text-[0.6875rem] leading-relaxed text-muted">{fmt(dict.cart.displayCurrencyNote, { display: money.code })}</p>}
          </div>
        </aside>
      </div>

      {postForm && (
        <form ref={formRef} method="POST" action={postForm.action} className="hidden">
          {Object.entries(postForm.fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        </form>
      )}
    </div>
  );
}
