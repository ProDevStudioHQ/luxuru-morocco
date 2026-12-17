"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useShop } from "@/components/layout/ShopProvider";

/** Colour temperature shown next to the brightness: dusk is warm candle light, full is reading light. */
const kelvin = (v: number) => Math.round((2200 + ((v - 20) / 80) * 800) / 50) * 50;

/**
 * "Dimmer" glass card in the hero. A real range input that sets --dim on the hero section;
 * the .room-light overlay reads it to make the room darker or brighter. Purely visual — no data.
 */
export function HeroDimmer({ initial = 85 }: { initial?: number }) {
  const { dict, locale } = useShop();
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const [v, setV] = useState(initial);
  useEffect(() => {
    const section = ref.current?.closest("section");
    section?.style.setProperty("--dim", String(v / 100));
  }, [v]);
  const pct = new Intl.NumberFormat(locale, { style: "percent" }).format(v / 100);
  return (
    <div ref={ref} className="glass w-full max-w-xs rounded-[22px] px-5 py-4">
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="text-sm font-semibold text-white">{dict.home.dimmer}</label>
        <output htmlFor={id} className="font-mono text-xs text-glow" dir="ltr">{pct} · {kelvin(v)}K</output>
      </div>
      <input
        id={id} type="range" min={20} max={100} step={1} value={v}
        onChange={(e) => setV(Number(e.target.value))}
        aria-valuetext={`${pct}, ${kelvin(v)} kelvin`}
        className="dimmer mt-3 w-full"
        style={{ "--fill": `${((v - 20) / 80) * 100}%` } as React.CSSProperties}
      />
      <p className="mt-1.5 flex justify-between font-mono text-[0.6875rem] text-white/55"><span>{dict.home.dimmerDusk}</span><span>{dict.home.dimmerFull}</span></p>
    </div>
  );
}
