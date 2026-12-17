import { headers } from "next/headers";
import { sha256 } from "./tokens";

export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

/** Hashed IP for privacy-preserving rate limiting / abuse logs. */
export async function ipKey(scope: string): Promise<string> {
  return `${scope}:${sha256(await clientIp()).slice(0, 24)}`;
}

/** Country hint from CDN headers (Vercel / Cloudflare), if present. */
export async function geoCountry(): Promise<string | undefined> {
  const h = await headers();
  const c = h.get("x-vercel-ip-country") || h.get("cf-ipcountry");
  return c && /^[A-Z]{2}$/.test(c) ? c : undefined;
}
