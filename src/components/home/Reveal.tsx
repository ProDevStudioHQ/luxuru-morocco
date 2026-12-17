"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Fades + slides content up once when it enters the viewport (CSS in globals.css: .reveal / .reveal-stagger).
 * `stagger` reveals direct children one after another. Content stays visible without JS or with reduced motion.
 */
export function Reveal({ children, className = "", delay = 0, stagger = false, as: Tag = "div" }: { children: ReactNode; className?: string; delay?: number; stagger?: boolean; as?: "div" | "ul" | "section" }) {
  const ref = useRef<HTMLElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setShown(true); io.disconnect(); } }, { rootMargin: "0px 0px -8% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref as never} className={`${className} ${stagger ? "reveal-stagger" : "reveal"} ${shown ? "is-in" : ""}`} style={delay ? { transitionDelay: `${delay}ms` } : undefined}>
      {children}
    </Tag>
  );
}
