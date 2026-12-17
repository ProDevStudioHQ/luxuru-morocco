"use client";

/**
 * Browser analytics beacon. Sends only when the visitor has accepted analytics cookies.
 * Purchases are NOT tracked from the browser — only from verified payment events.
 */
export const CONSENT_KEY = "lm_consent";
type Consent = "analytics" | "essential";

export function getConsent(): Consent | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(/(?:^|; )lm_consent=([^;]+)/);
  return m ? (decodeURIComponent(m[1]) as Consent) : null;
}

export function setConsent(v: Consent) {
  document.cookie = `${CONSENT_KEY}=${v}; path=/; max-age=${180 * 86400}; samesite=lax`;
}

function sessionId(): string {
  let id = sessionStorage.getItem("lm_sid");
  if (!id) { id = crypto.randomUUID(); sessionStorage.setItem("lm_sid", id); }
  return id;
}

export function track(type: string, data: Record<string, unknown> = {}) {
  try {
    if (getConsent() !== "analytics") return;
    const body = JSON.stringify({ type, sessionId: sessionId(), ...data });
    if (navigator.sendBeacon) navigator.sendBeacon("/api/analytics", new Blob([body], { type: "application/json" }));
    else fetch("/api/analytics", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true });
  } catch {}
}
