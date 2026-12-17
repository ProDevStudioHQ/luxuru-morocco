"use client";

import { useEffect } from "react";

/**
 * Pointer effects for the whole storefront, via ONE delegated listener (no per-card React state):
 *  - .spotlight / .light-follow → sets --mx/--my so a soft glow (or the hero's "room light") follows the pointer
 *  - .tilt       → sets --rx/--ry for a subtle 3D tilt
 *  - .magnetic   → nudges the element toward the pointer (main CTAs)
 * Only runs on fine pointers with hover, ≥ 1024px wide, and without reduced motion.
 */
export function Effects() {
  useEffect(() => {
    const ok = window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 1024px) and (prefers-reduced-motion: no-preference)");
    if (!ok.matches) return;
    let frame = 0;
    let last: PointerEvent | null = null;
    const magnets = new Set<HTMLElement>();

    const run = () => {
      frame = 0;
      const e = last;
      if (!e || !(e.target instanceof Element)) return;
      const spot = e.target.closest<HTMLElement>(".spotlight, .light-follow");
      if (spot) {
        const r = spot.getBoundingClientRect();
        spot.style.setProperty("--mx", `${e.clientX - r.left}px`);
        spot.style.setProperty("--my", `${e.clientY - r.top}px`);
      }
      const tilt = e.target.closest<HTMLElement>(".tilt");
      if (tilt) {
        const r = tilt.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        tilt.style.setProperty("--rx", `${(-y * 6).toFixed(2)}deg`);
        tilt.style.setProperty("--ry", `${(x * 6).toFixed(2)}deg`);
        tilt.style.setProperty("--ty", "-4px");
      }
      const mag = e.target.closest<HTMLElement>(".magnetic");
      magnets.forEach((m) => { if (m !== mag) { m.style.transform = ""; magnets.delete(m); } });
      if (mag) {
        const r = mag.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) * 0.18;
        const dy = (e.clientY - (r.top + r.height / 2)) * 0.28;
        mag.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
        magnets.add(mag);
      }
    };
    const onMove = (e: PointerEvent) => { last = e; if (!frame) frame = requestAnimationFrame(run); };
    const onOut = (e: PointerEvent) => {
      if (!(e.target instanceof Element)) return;
      const tilt = e.target.closest<HTMLElement>(".tilt");
      if (tilt && !(e.relatedTarget instanceof Node && tilt.contains(e.relatedTarget))) {
        tilt.style.removeProperty("--rx"); tilt.style.removeProperty("--ry"); tilt.style.removeProperty("--ty");
      }
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerout", onOut, { passive: true });
    return () => {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerout", onOut);
      if (frame) cancelAnimationFrame(frame);
      magnets.forEach((m) => { m.style.transform = ""; });
    };
  }, []);
  return null;
}
