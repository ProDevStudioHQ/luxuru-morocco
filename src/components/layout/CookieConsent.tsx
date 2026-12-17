"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { useShop } from "./ShopProvider";
import { getConsent, setConsent } from "@/lib/analytics-client";
import { lp } from "@/lib/i18n/config";

// Consent lives in a cookie (an external store). Listeners let the banner re-read it after a choice.
const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; };
const needsChoice = () => getConsent() === null;
const onServer = () => false; // never render the banner in SSR HTML; it appears after hydration

/** GDPR-style consent: only essential cookies until the visitor opts in to analytics. */
export function CookieConsent() {
  const { dict, locale } = useShop();
  const show = useSyncExternalStore(subscribe, needsChoice, onServer);
  if (!show) return null;
  const choose = (v: "analytics" | "essential") => { setConsent(v); listeners.forEach((l) => l()); };
  return (
    <div role="region" aria-label={dict.cookies.title} className="fixed inset-x-3 bottom-3 z-[55] mx-auto max-w-xl rounded-xs border border-line bg-ivory p-5 shadow-lift sm:inset-x-6 sm:bottom-6 sm:me-24 animate-rise">
      <p className="font-serif text-xl">{dict.cookies.title}</p>
      <p className="mt-2 text-sm text-muted">{dict.cookies.body} <Link href={lp(locale, "/pages/cookies")} className="link">{dict.cookies.policy}</Link></p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="btn-outline btn-sm flex-1" onClick={() => choose("essential")}>{dict.cookies.reject}</button>
        <button type="button" className="btn-primary btn-sm flex-1" onClick={() => choose("analytics")}>{dict.cookies.accept}</button>
      </div>
    </div>
  );
}
