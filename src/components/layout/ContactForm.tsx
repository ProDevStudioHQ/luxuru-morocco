"use client";

import { useFormAction } from "@/components/ui/useFormAction";
import Script from "next/script";
import { submitContact, type FormState } from "@/app/actions/forms";
import { useShop } from "./ShopProvider";

/** Optional Cloudflare Turnstile (requires TURNSTILE_SECRET_KEY on the server as well). */
const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

export function ContactForm() {
  const { dict, locale } = useShop();
  const [state, action, pending] = useFormAction<FormState>("submitContact", submitContact, {});
  if (state.ok) return <p role="status" className="notice-ok">{state.message}</p>;
  const err = (k: string) => (state.errors?.[k] ? <p className="field-error">{state.errors[k]}</p> : null);
  return (
    <form {...action} className="grid gap-5 sm:grid-cols-2" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <div aria-hidden className="sr-only"><input name="website" tabIndex={-1} autoComplete="off" /></div>
      <label><span className="label">{dict.common.name}</span><input name="name" required autoComplete="name" className="input" aria-invalid={!!state.errors?.name} />{err("name")}</label>
      <label><span className="label">{dict.common.email}</span><input name="email" type="email" required autoComplete="email" className="input" aria-invalid={!!state.errors?.email} />{err("email")}</label>
      <label><span className="label">{dict.common.phone} <span className="text-muted">({dict.common.optional})</span></span><input name="phone" type="tel" autoComplete="tel" className="input" /></label>
      <label><span className="label">{dict.contact.subject}</span><input name="subject" required className="input" aria-invalid={!!state.errors?.subject} />{err("subject")}</label>
      {SITE_KEY && <div className="sm:col-span-2"><Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" strategy="lazyOnload" /><div className="cf-turnstile" data-sitekey={SITE_KEY} data-language={locale} /></div>}
      <label className="sm:col-span-2"><span className="label">{dict.common.message}</span><textarea name="message" required minLength={10} className="input" aria-invalid={!!state.errors?.message} />{err("message")}</label>
      {state.message && <p className="field-error sm:col-span-2" role="alert">{state.message}</p>}
      <div className="sm:col-span-2"><button className="btn-primary" disabled={pending}>{pending ? dict.common.loading : dict.contact.send}</button></div>
    </form>
  );
}
