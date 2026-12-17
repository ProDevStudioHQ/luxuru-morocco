"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { useShop } from "./ShopProvider";

/** Reading-progress bar (CSS scroll timeline, no JS) and a back-to-top button after the first screen. */
export function ScrollExtras() {
  const { dict } = useShop();
  const [show, setShow] = useState(false);
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > window.innerHeight * 1.2);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <>
      <div className="scroll-progress" aria-hidden />
      <button
        type="button" aria-label={dict.nav.backToTop} title={dict.nav.backToTop} tabIndex={show ? 0 : -1} aria-hidden={!show}
        onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}
        className={`fixed bottom-24 end-5 z-40 flex size-12 items-center justify-center rounded-full border border-white/15 bg-primary-deep text-on-primary shadow-lift transition-[opacity,transform] duration-300 hover:bg-primary ${show ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0"}`}
      >
        <Icon name="chevronDown" size={20} className="rotate-180" />
      </button>
    </>
  );
}
