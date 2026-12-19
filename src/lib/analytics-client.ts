"use client";

/**
 * Browser analytics beacon. Sends only when the visitor has accepted analytics cookies.
 * Purchases are NOT tracked from the browser — only from verified payment events.
 */
export const CONSENT_KEY = "lm_consent";
/** Window event fired when the visitor makes a choice in the cookie banner. */
export const CONSENT_EVENT = "lm:consent";
type Consent = "analytics" | "essential";

export function getConsent(): Consent | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(/(?:^|; )lm_consent=([^;]+)/);
  return m ? (decodeURIComponent(m[1]) as Consent) : null;
}

export function setConsent(v: Consent) {
  document.cookie = `${CONSENT_KEY}=${v}; path=/; max-age=${180 * 86400}; samesite=lax`;
  if (v !== "analytics") localStorage.removeItem("lm_vid");
  window.dispatchEvent(new Event(CONSENT_EVENT));
}

/** One visit: the same tab, until 30 minutes without activity. */
function sessionId(): string {
  const now = Date.now(), last = Number(sessionStorage.getItem("lm_sid_at"));
  let id = sessionStorage.getItem("lm_sid");
  if (!id || (last && now - last > 30 * 60_000)) {
    id = crypto.randomUUID();
    sessionStorage.setItem("lm_sid", id);
    sessionStorage.removeItem("lm_src");
  }
  sessionStorage.setItem("lm_sid_at", String(now));
  return id;
}

const SITES: [RegExp, string][] = [
  [/(^|\.)google\./, "google"], [/(^|\.)bing\.com$/, "bing"], [/(^|\.)instagram\.com$/, "instagram"], [/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/, "facebook"],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, "whatsapp"], [/(^|\.)tiktok\.com$/, "tiktok"], [/(^|\.)(pinterest\.[a-z.]+|pin\.it)$/, "pinterest"], [/(^|\.)(youtube\.com|youtu\.be)$/, "youtube"],
  [/(^|\.)(chatgpt\.com|openai\.com)$/, "chatgpt"],
];

/** Where this visit came from: the campaign link first, then the site the visitor clicked on. */
function source(): { src: string; camp?: string } {
  const saved = sessionStorage.getItem("lm_src");
  if (saved) return JSON.parse(saved);
  const q = new URLSearchParams(location.search), clean = (v: string | null) => (v ?? "").toLowerCase().replace(/[^\p{L}\p{N} ._-]/gu, "").trim().slice(0, 60);
  let src = clean(q.get("utm_source")) || (q.has("gclid") ? "google" : q.has("fbclid") ? "facebook" : q.has("ttclid") ? "tiktok" : "");
  if (!src && document.referrer) {
    const host = new URL(document.referrer).hostname.replace(/^www\./, "");
    if (host !== location.hostname.replace(/^www\./, "")) src = SITES.find(([re]) => re.test(host))?.[1] ?? host.slice(0, 60);
  }
  const out = { src: src || "direct", camp: clean(q.get("utm_campaign")) || undefined };
  sessionStorage.setItem("lm_src", JSON.stringify(out));
  return out;
}

export function visitInfo(): Record<string, unknown> {
  try {
    sessionId(); // starts a new visit (and its source) first when the last one is over
    let v = localStorage.getItem("lm_vid");
    if (!v) { v = crypto.randomUUID(); localStorage.setItem("lm_vid", v); }
    const w = Math.min(screen.width, window.innerWidth || screen.width);
    return { v, device: w < 768 ? "phone" : w < 1100 && navigator.maxTouchPoints > 1 ? "tablet" : "computer", tz: Intl.DateTimeFormat().resolvedOptions().timeZone, ...source() };
  } catch {
    return {};
  }
}

export function track(type: string, data: Record<string, unknown> = {}) {
  try {
    if (getConsent() !== "analytics") return;
    const body = JSON.stringify({ type, sessionId: sessionId(), ...data });
    if (navigator.sendBeacon) navigator.sendBeacon("/api/analytics", new Blob([body], { type: "application/json" }));
    else fetch("/api/analytics", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true });
  } catch {}
}
