"use client";

import { Icon } from "@/components/ui/Icon";
import { useShop } from "@/components/layout/ShopProvider";

export function QuantityStepper({ value, max, onChange, size = "md", min = 1 }: { value: number; max: number; onChange: (v: number) => void; size?: "sm" | "md"; min?: number }) {
  const { dict } = useShop();
  const h = size === "sm" ? "h-9" : "h-12";
  const w = size === "sm" ? "w-9" : "w-12";
  return (
    <div className={`inline-flex items-center border border-line ${h}`} role="group" aria-label={dict.product.quantity}>
      <button type="button" className={`${w} flex h-full items-center justify-center disabled:opacity-30`} aria-label={dict.cart.decrease} disabled={value <= min} onClick={() => onChange(value - 1)}><Icon name="minus" size={14} /></button>
      <span className="min-w-8 text-center text-sm tabular-nums" aria-live="polite">{value}</span>
      <button type="button" className={`${w} flex h-full items-center justify-center disabled:opacity-30`} aria-label={dict.cart.increase} disabled={value >= max} onClick={() => onChange(value + 1)}><Icon name="plus" size={14} /></button>
    </div>
  );
}
