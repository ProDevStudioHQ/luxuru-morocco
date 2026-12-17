"use client";

import { useEffect, useRef, useState } from "react";

/** Counts up to `value` once it scrolls into view. Screen readers get the final number immediately. */
export function Counter({ value, suffix = "", locale, duration = 1600 }: { value: number; suffix?: string; locale: string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [n, setN] = useState(value);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Start from zero only on the client, so the server HTML already shows the real number.
    setN(0);
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const tick = (t: number) => {
        const p = Math.min(1, (t - t0) / duration);
        setN(Math.round(value * (1 - Math.pow(1 - p, 3))));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, { threshold: 0.4 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [value, duration]);
  const fmt = new Intl.NumberFormat(locale);
  return (
    <span ref={ref}>
      <span aria-hidden className="tabular-nums">{fmt.format(n)}{suffix}</span>
      <span className="sr-only">{fmt.format(value)}{suffix}</span>
    </span>
  );
}
