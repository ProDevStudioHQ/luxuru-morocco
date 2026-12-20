"use client";

import Image from "next/image";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { videoEmbed } from "@/lib/video";
import { useShop } from "@/components/layout/ShopProvider";

export type GalleryItem = { url: string; alt: string; kind: "PRODUCT" | "LIFESTYLE" | "DETAIL" | "VIDEO"; width?: number | null; height?: number | null };

function Media({ item, sizes, priority, onShape }: { item: GalleryItem; sizes: string; priority?: boolean; onShape?: (w: number, h: number) => void }) {
  if (item.kind === "VIDEO") {
    const v = videoEmbed(item.url);
    return v.type === "iframe"
      ? <iframe src={v.src} title={item.alt} className="absolute inset-0 size-full" allow="autoplay; fullscreen; picture-in-picture" allowFullScreen loading="lazy" />
      : <video src={v.src} className="absolute inset-0 size-full bg-night object-contain" controls playsInline preload="metadata" aria-label={item.alt} onLoadedMetadata={(e) => onShape?.(e.currentTarget.videoWidth, e.currentTarget.videoHeight)} />;
  }
  return (
    <Image src={item.url} alt={item.alt} fill sizes={sizes} priority={priority} onLoad={(e) => onShape?.(e.currentTarget.naturalWidth, e.currentTarget.naturalHeight)}
      className="object-cover" />
  );
}

/** Thumbnail for a video: first frame for files, a branded tile for YouTube/Vimeo (no third-party request until played). */
function VideoThumb({ url, label }: { url: string; label: string }) {
  const v = videoEmbed(url);
  return (
    <span className="absolute inset-0 flex items-center justify-center bg-primary-deep text-white">
      {v.type === "file" && <video src={`${v.src}#t=0.5`} muted playsInline preload="metadata" className="absolute inset-0 size-full object-cover" aria-hidden tabIndex={-1} />}
      <span className="relative flex size-8 items-center justify-center rounded-full bg-surface/90 text-primary-ink shadow-soft"><Icon name="play" size={13} /></span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function Gallery({ items }: { items: GalleryItem[] }) {
  const { dict } = useShop();
  const [index, setIndex] = useState(0);
  const [full, setFull] = useState(false);
  const touch = useRef<number | null>(null);
  const swiped = useRef(false);
  // The frame takes the shape of the photo or video, so it is shown whole without bars.
  const [seen, setSeen] = useState<Record<string, number>>({});
  const count = items.length;
  const go = useCallback((d: number) => { setIndex((i) => (i + d + count) % count); }, [count]);

  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => {
      const rtl = document.dir === "rtl";
      if (e.key === "Escape") setFull(false);
      if (e.key === "ArrowRight") go(rtl ? -1 : 1);
      if (e.key === "ArrowLeft") go(rtl ? 1 : -1);
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [full, go]);

  if (!count) return <div className="frame aspect-[4/5]" />;
  const current = items[index];
  const shape = Math.min(2, Math.max(0.66, seen[current.url] ?? (current.width && current.height ? current.width / current.height : current.kind === "VIDEO" ? 16 / 9 : 0.8)));
  const firstVideo = items.findIndex((it) => it.kind === "VIDEO");
  const firstPhoto = items.findIndex((it) => it.kind !== "VIDEO");
  const photoCount = items.filter((it) => it.kind !== "VIDEO").length;
  const swipe = {
    onTouchStart: (e: React.TouchEvent) => { touch.current = e.touches[0].clientX; swiped.current = false; },
    onTouchEnd: (e: React.TouchEvent) => {
      if (touch.current === null) return;
      const dx = e.changedTouches[0].clientX - touch.current;
      const rtl = document.dir === "rtl";
      if (Math.abs(dx) > 40) { swiped.current = true; go((dx < 0) !== rtl ? 1 : -1); }
      touch.current = null;
    },
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Thumbnails */}
      {count > 1 && (
        <ul className="scrollbar-none order-2 flex gap-2.5 overflow-x-auto p-1" aria-label="Thumbnails">
          {items.map((it, i) => (
            <li key={`${it.url}-${i}`} className="shrink-0">
              <button type="button" onClick={() => setIndex(i)} aria-label={`${i + 1} / ${count}`} aria-current={i === index}
                className={`frame relative block aspect-[var(--card-ratio)] w-24 rounded-xl transition-opacity sm:w-28 ${i === index ? "ring-2 ring-primary ring-offset-2 ring-offset-surface" : "opacity-70 hover:opacity-100"}`}>
                {it.kind === "VIDEO" ? <VideoThumb url={it.url} label={dict.product.video} />
                  : <Image src={it.url} alt="" fill sizes="112px" className="object-cover" />}
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Main stage */}
      <div className="relative mx-auto w-full [--stage:62vh] lg:[--stage:85vh]" style={{ maxWidth: `calc(var(--stage) * ${shape})` }} {...swipe}>
        <div
          style={{ aspectRatio: shape }}
          className={`frame rounded-[var(--radius-md)] ${current.kind !== "VIDEO" ? "cursor-zoom-in" : ""}`}
          onClick={() => { if (current.kind !== "VIDEO" && !swiped.current) setFull(true); }}
          role={current.kind !== "VIDEO" ? "button" : undefined}
          aria-label={current.kind !== "VIDEO" ? dict.product.fullscreen : undefined}
          tabIndex={current.kind !== "VIDEO" ? 0 : undefined}
          onKeyDown={(e) => { if (current.kind !== "VIDEO" && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); setFull(true); } }}
        >
          <Media item={current} sizes="(min-width:1024px) 58vw, 100vw" priority={index === 0} onShape={(w, h) => { if (w && h) setSeen((m) => (m[current.url] === w / h ? m : { ...m, [current.url]: w / h })); }} />
        </div>
        <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center justify-between">
          {count > 1 ? (
            <div className="pointer-events-auto flex gap-1">
              <button type="button" className="flex size-10 items-center justify-center rounded-full bg-surface shadow-soft" aria-label={dict.product.previous} onClick={() => go(-1)}><Icon name="chevronLeft" size={18} className="flip-rtl" /></button>
              <button type="button" className="flex size-10 items-center justify-center rounded-full bg-surface shadow-soft" aria-label={dict.product.next} onClick={() => go(1)}><Icon name="chevronRight" size={18} className="flip-rtl" /></button>
            </div>
          ) : <span />}
          <button type="button" className="pointer-events-auto flex size-10 items-center justify-center rounded-full bg-surface shadow-soft" aria-label={dict.product.fullscreen} onClick={() => setFull(true)}><Icon name="expand" size={16} /></button>
        </div>
        {firstVideo >= 0 && (
          <div className="absolute start-3 top-3 flex gap-1 rounded-full bg-surface/90 p-1 text-[0.8125rem] font-semibold shadow-soft backdrop-blur-sm" role="group" aria-label={dict.product.photos + " / " + dict.product.videos}>
            {firstPhoto >= 0 && (
              <button type="button" aria-pressed={current.kind !== "VIDEO"} onClick={() => { setIndex(firstPhoto); }} className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 transition-colors ${current.kind !== "VIDEO" ? "bg-primary text-on-primary" : "text-ink hover:bg-tint"}`}>
                <Icon name="grid" size={13} />{dict.product.photos} <span className="opacity-70">{photoCount}</span>
              </button>
            )}
            <button type="button" aria-pressed={current.kind === "VIDEO"} onClick={() => { setIndex(current.kind === "VIDEO" ? index : firstVideo); }} className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 transition-colors ${current.kind === "VIDEO" ? "bg-accent text-white" : "text-ink hover:bg-tint"}`}>
              <Icon name="play" size={12} />{dict.product.videos} <span className="opacity-70">{count - photoCount}</span>
            </button>
          </div>
        )}
        <p className="sr-only" aria-live="polite">{index + 1} / {count}</p>
      </div>

      {/* In <body>, so it always covers the whole screen, header included. */}
      {full && createPortal(
        <div role="dialog" aria-modal="true" aria-label={dict.product.fullscreen} className="fixed inset-0 z-[80] flex flex-col bg-charcoal/97 text-white animate-fade" {...swipe}>
          <div className="flex items-center justify-between px-5 py-4 text-sm">
            <span className="tabular-nums">{index + 1} / {count}</span>
            <button type="button" className="btn-icon hover:bg-white/10" aria-label={dict.product.closeGallery} onClick={() => setFull(false)} autoFocus><Icon name="close" /></button>
          </div>
          <div className="relative flex-1">
            <div className="absolute inset-0 m-auto">
              {current.kind === "VIDEO" ? <Media item={current} sizes="100vw" /> : <Image src={current.url} alt={current.alt} fill sizes="100vw" className="object-contain" />}
            </div>
            {count > 1 && (
              <>
                <button type="button" className="absolute start-3 top-1/2 flex size-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 hover:bg-white/20" aria-label={dict.product.previous} onClick={() => go(-1)}><Icon name="chevronLeft" className="flip-rtl" /></button>
                <button type="button" className="absolute end-3 top-1/2 flex size-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 hover:bg-white/20" aria-label={dict.product.next} onClick={() => go(1)}><Icon name="chevronRight" className="flip-rtl" /></button>
              </>
            )}
          </div>
          <p className="px-5 py-4 text-center text-sm text-white/70">{current.alt}</p>
        </div>,
        document.body,
      )}
    </div>
  );
}
