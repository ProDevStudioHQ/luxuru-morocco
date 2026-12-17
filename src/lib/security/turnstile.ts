import { env } from "@/lib/env";

/**
 * Optional Cloudflare Turnstile verification. When TURNSTILE_SECRET_KEY is not
 * configured, forms rely on honeypot + rate limiting instead.
 */
export async function verifyHuman(token: string | undefined | null, ip?: string): Promise<boolean> {
  if (!env.turnstileSecret) return true;
  if (!token) return false;
  const body = new URLSearchParams({ secret: env.turnstileSecret, response: token });
  if (ip) body.set("remoteip", ip);
  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
  const data = (await res.json()) as { success?: boolean };
  return data.success === true;
}
