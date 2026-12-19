"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { Icon } from "@/components/ui/Icon";
import { useShop } from "@/components/layout/ShopProvider";
import { fmt } from "@/lib/i18n/config";
import { middleRatio } from "@/lib/photo-size";

const QUERY = "(prefers-reduced-motion: reduce)";
const subscribeMotion = (cb: () => void) => { const m = window.matchMedia(QUERY); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); };

/**
 * Hero photos. One photo: a still image. Several: a cross-fading slideshow (dashboard → Home page), with dots, arrows,
 * swipe and a pause button. It also stops on hover or keyboard focus, in a hidden tab, and for visitors who asked for less motion.
 * The frame takes the shape of the current photo, so photos are shown whole without bars. The space around it stays the
 * same for all photos, so the page does not jump when shapes differ; a tall photo among wide ones is shown narrower.
 * `full`: a wide banner in one of three sizes. One frame for all photos (the usual shape; at least 16:9 on larger screens, so it never gets taller than that).
 */
export function HeroSlides({ photos, alt, seconds, full }: { photos: { src: string; ratio: number | null }[]; alt: string; seconds: number; full?: "medium" | "large" | "screen" }) {
  const { dict } = useShop();
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  // Only the current photo and the next one are downloaded; the others follow as the show advances.
  const [loaded, setLoaded] = useState(1);
  const reduced = useSyncExternalStore(subscribeMotion, () => window.matchMedia(QUERY).matches, () => true);
  const touch = useRef<number | null>(null);
  // The server knows the shape of stored photos; others are measured when they load.
  const [seen, setSeen] = useState<Record<string, number>>({});
  const shape = (p: { src: string; ratio: number | null }) => Math.min(2.4, Math.max(0.8, seen[p.src] ?? p.ratio ?? 4 / 3));
  const shapes = photos.map(shape);
  const space = photos.length ? Math.max(Math.min(...shapes), Math.min(4 / 3, Math.max(...shapes))) : 4 / 3;
  const now = shapes[i] ?? space;
  const usual = Math.max(1, middleRatio(shapes) ?? 16 / 9);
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
      className={full ? `relative aspect-[var(--shape)] sm:aspect-[var(--wide)] ${full === "medium" ? "mx-auto sm:w-[min(100%,max(46rem,min(75rem,(100svh-17rem)*var(--wide))))]" : ""}` : "relative flex items-center justify-center lg:order-2"}
      style={full ? ({ "--shape": usual, "--wide": Math.max(usual, 16 / 9) } as CSSProperties) : { aspectRatio: space }}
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
      <div className={full ? `absolute inset-0 overflow-hidden bg-night ${full === "screen" ? "" : "rounded-[22px] shadow-lift sm:rounded-[28px]"}` : "relative overflow-hidden rounded-[22px] bg-night shadow-lift transition-[width,aspect-ratio] duration-700 ease-out motion-reduce:duration-0 sm:rounded-[28px]"} style={full ? undefined : { width: `${Math.min(100, (now / space) * 100)}%`, aspectRatio: now }}>
      {photos.slice(0, loaded).map(({ src }, k) => (
        <div key={src} aria-hidden={k !== i} className={`absolute inset-0 transition-opacity duration-1000 ease-out motion-reduce:duration-0 ${k === i ? "opacity-100" : "opacity-0"}`}>
          <Image src={src} alt={k === 0 ? alt : fmt(dict.home.heroPhotoN, { n: k + 1, total: n })} fill {...(k === 0 ? { priority: true } : {})} quality={90} sizes={full === "medium" ? "(min-width:1280px) 1200px, 100vw" : full === "large" ? "(min-width:1400px) 1320px, 100vw" : full ? "100vw" : "(min-width:1400px) 820px, (min-width:1024px) 58vw, 100vw"} className="object-cover"
            onLoad={(e) => { const { naturalWidth: w, naturalHeight: h } = e.currentTarget; if (w && h) setSeen((m) => (Math.abs((m[src] ?? photos[k].ratio ?? 0) - w / h) < 0.02 ? m : { ...m, [src]: w / h })); }} />
        </div>
      ))}
      </div>
      {many && (
        <div className="absolute inset-x-3 bottom-3 z-10 flex items-center justify-between gap-2 sm:inset-x-4 sm:bottom-4">
          <button type="button" onClick={() => go(i - 1)} aria-label={dict.product.previous} className={btn}><Icon name="chevronLeft" size={18} className="flip-rtl" /></button>
          <div className="flex items-center rounded-full bg-night/60 px-2 backdrop-blur-md">
            {photos.map(({ src }, k) => (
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
