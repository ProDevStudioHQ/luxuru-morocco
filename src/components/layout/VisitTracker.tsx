"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { CONSENT_EVENT, getConsent, track, visitInfo } from "@/lib/analytics-client";

const IDLE = 60_000;

/**
 * Measures page views and the time really spent on each page (tab visible and the visitor active in the last minute).
 * Sends nothing until the visitor accepts analytics.
 */
export function VisitTracker({ locale }: { locale: string }) {
  const pathname = usePathname();
  useEffect(() => {
    const path = pathname.replace(new RegExp(`^/${locale}(?=/|$)`), "") || "/";
    let viewed = false, ms = 0, last = Date.now(), active = last, visible = !document.hidden;
    const view = () => {
      if (viewed || getConsent() !== "analytics") return;
      viewed = true; last = Date.now(); ms = 0;
      track("page_view", { meta: { path, locale, ...visitInfo() } });
    };
    const tick = () => {
      const now = Date.now();
      if (visible && now - active < IDLE) ms += Math.min(now - last, 6000);
      last = now;
    };
    const flush = () => {
      tick();
      const s = Math.round(ms / 1000);
      if (viewed && s >= 1) { track("page_time", { meta: { path, s } }); ms = 0; }
    };
    const onVisible = () => { if (document.hidden) { flush(); visible = false; } else { last = active = Date.now(); visible = true; } };
    const onActive = () => { active = Date.now(); };
    // A short delay: a page left at once (redirects) is not a visit.
    const start = setTimeout(view, 300);
    const timer = setInterval(tick, 5000);
    const moves = ["pointerdown", "pointermove", "keydown", "scroll", "touchstart"] as const;
    moves.forEach((e) => window.addEventListener(e, onActive, { passive: true }));
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pagehide", flush);
    window.addEventListener(CONSENT_EVENT, view);
    return () => {
      flush();
      clearTimeout(start); clearInterval(timer);
      moves.forEach((e) => window.removeEventListener(e, onActive));
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pagehide", flush);
      window.removeEventListener(CONSENT_EVENT, view);
    };
  }, [pathname, locale]);
  return null;
}
