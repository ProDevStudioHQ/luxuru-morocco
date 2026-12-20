"use client";

import Link from "next/link";
import { useId } from "react";
import { useFormAction } from "@/components/ui/useFormAction";
import { subscribeNewsletter, type FormState } from "@/app/actions/forms";
import { useShop } from "./ShopProvider";
import { lp } from "@/lib/i18n/config";

export function NewsletterForm({ tone = "dark" }: { tone?: "dark" | "light" }) {
  const { dict, locale } = useShop();
  const [state, action, pending] = useFormAction<FormState>("subscribeNewsletter", subscribeNewsletter, {});
  const id = useId();
  const light = tone === "light";
  if (state.ok) return <p role="status" className={`rounded-full px-5 py-3 text-[0.9375rem] font-medium ${light ? "bg-white/10 text-white" : "bg-sand"}`}>{state.message}</p>;
  return (
    <form {...action} noValidate className="w-full">
      <input type="hidden" name="locale" value={locale} />
      <div aria-hidden className="sr-only"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <div className={`flex items-center gap-1 rounded-full p-1 ps-5 ${light ? "bg-white/10 ring-1 ring-white/20 focus-within:ring-white/60" : "bg-surface ring-1 ring-line-strong focus-within:ring-ink"}`}>
        <label htmlFor={`${id}-email`} className="sr-only">{dict.common.email}</label>
        <input id={`${id}-email`} name="email" type="email" required autoComplete="email" placeholder={dict.newsletter.placeholder}
          aria-invalid={!!state.errors?.email} aria-describedby={state.errors?.email ? `${id}-err` : undefined}
          className={`h-11 min-w-0 flex-1 bg-transparent text-[0.9375rem] focus:outline-none ${light ? "text-white placeholder:text-white/55" : "placeholder:text-muted"}`} />
        <button type="submit" disabled={pending} className={`h-11 shrink-0 rounded-full px-5 text-sm font-semibold transition-colors disabled:opacity-60 ${light ? "bg-glow text-night hover:bg-white" : "bg-primary text-on-primary hover:bg-primary-deep"}`}>{pending ? dict.common.loading : dict.newsletter.subscribe}</button>
      </div>
      {state.errors?.email && <p id={`${id}-err`} className="field-error">{state.errors.email}</p>}
      <label className={`mt-4 flex items-start gap-3 text-xs leading-relaxed ${light ? "text-white/65" : "text-muted"}`}>
        <input type="checkbox" name="consent" className="checkbox mt-0.5" required aria-invalid={!!state.errors?.consent} />
        <span>{dict.newsletter.consent} <Link href={lp(locale, "/pages/privacy")} className="link">{dict.footer.privacy}</Link></span>
      </label>
      {state.errors?.consent && <p className="field-error">{state.errors.consent}</p>}
      {state.message && !state.ok && <p className="field-error">{state.message}</p>}
    </form>
  );
}
