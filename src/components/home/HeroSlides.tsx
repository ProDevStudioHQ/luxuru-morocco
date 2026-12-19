"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/ui/Icon";
import { useShop } from "@/components/layout/ShopProvider";
import { fmt } from "@/lib/i18n/config";

const QUERY = "(prefers-reduced-motion: reduce)";
const subscribeMotion = (cb: () => void) => { const m = window.matchMedia(QUERY); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); };

/**
 * Hero photos. One photo: a still image. Several: a cross-fading slideshow (dashboard → Home page), with dots, arrows,
 * swipe and a pause button. It also stops on hover or keyboard focus, in a hidden tab, and for visitors who asked for less motion.
 * Every photo is shown whole (object-contain) over a blurred copy of itself.
 */
export function HeroSlides({ photos, alt, seconds }: { photos: string[]; alt: string; seconds: number }) {
  const { dict } = useShop();
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  // Only the current photo and the next one are downloaded; the others follow as the show advances.
  const [loaded, setLoaded] = useState(1);
  const reduced = useSyncExternalStore(subscribeMotion, () => window.matchMedia(QUERY).matches, () => true);
  const touch = useRef<number | null>(null);
  const n = photos.length;
  const many = n > 1;
  const running = many && !paused && !held && !reduced;

  const go = (to: number) => { const t = (to + n) % n; setI(t); setLoaded((l) => Math.max(l, Math.min(n, t + 2))); };

  useEffect(() => {
    if (!many) return;
    const t = setTimeout(() => setLoaded((l) => Math.max(l, 2)), 1500);
    return () => clearTimeout(t);
  }, [many]);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      if (document.hidden) return;
      setI((c) => { const next = (c + 1) % n; setLoaded((l) => Math.max(l, Math.min(n, next + 2))); return next; });
    }, seconds * 1000);
    return () => clearInterval(t);
  }, [running, seconds, n, i]);

  const btn = "flex size-11 items-center justify-center rounded-full bg-night/60 text-white backdrop-blur-md transition-colors hover:bg-night/85";
  return (
    <figure
      className="relative aspect-[4/3] overflow-hidden rounded-[22px] bg-night shadow-lift sm:rounded-[28px] lg:order-2"
      {...(many ? { role: "group", "aria-roledescription": "carousel", "aria-label": dict.home.heroPhotos } : {})}
      onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)}
      onFocus={(e) => { if (e.target.matches(":focus-visible")) setHeld(true); }} onBlur={() => setHeld(false)}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        if (touch.current === null || !many) return;
        const dx = e.changedTouches[0].clientX - touch.current;
        touch.current = null;
        if (Math.abs(dx) > 45) go(i + (dx < 0 ? 1 : -1) * (document.documentElement.dir === "rtl" ? -1 : 1));
      }}
    >
      {photos.slice(0, loaded).map((src, k) => (
        <div key={src} aria-hidden={k !== i} className={`absolute inset-0 transition-opacity duration-1000 ease-out motion-reduce:duration-0 ${k === i ? "opacity-100" : "opacity-0"}`}>
          <Image src={src} alt="" aria-hidden fill sizes="(min-width:1024px) 40vw, 60vw" quality={40} className="scale-110 object-cover opacity-60 blur-2xl" />
          <Image src={src} alt={k === 0 ? alt : fmt(dict.home.heroPhotoN, { n: k + 1, total: n })} fill {...(k === 0 ? { priority: true } : {})} quality={90} sizes="(min-width:1400px) 820px, (min-width:1024px) 58vw, 100vw" className="object-contain" />
        </div>
      ))}
      {many && (
        <div className="absolute inset-x-3 bottom-3 z-10 flex items-center justify-between gap-2 sm:inset-x-4 sm:bottom-4">
          <button type="button" onClick={() => go(i - 1)} aria-label={dict.product.previous} className={btn}><Icon name="chevronLeft" size={18} className="flip-rtl" /></button>
          <div className="flex items-center rounded-full bg-night/60 px-2 backdrop-blur-md">
            {photos.map((src, k) => (
              <button key={src} type="button" onClick={() => go(k)} aria-label={fmt(dict.home.heroPhotoN, { n: k + 1, total: n })} aria-current={k === i} className="flex h-11 items-center px-1">
                <span className={`block h-2 rounded-full transition-all duration-300 ${k === i ? "w-6 bg-glow" : "w-2 bg-white/60"}`} />
              </button>
            ))}
            {!reduced && (
              <button type="button" onClick={() => setPaused((p) => !p)} aria-label={paused ? dict.home.heroPlay : dict.home.heroPause} className="flex size-11 items-center justify-center text-white">
                <Icon name={paused ? "play" : "pause"} size={15} />
              </button>
            )}
          </div>
          <button type="button" onClick={() => go(i + 1)} aria-label={dict.product.next} className={btn}><Icon name="chevronRight" size={18} className="flip-rtl" /></button>
        </div>
      )}
    </figure>
  );
}
