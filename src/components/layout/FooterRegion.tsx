"use client";
import { LocaleCurrency } from "./Header";
export function FooterRegion({ currencies, label }: { currencies: { code: string; name: string }[]; label: string }) {
  return <div className="flex items-center gap-3"><span className="sr-only">{label}</span><LocaleCurrency currencies={currencies} tone="light" placement="up" /></div>;
}
