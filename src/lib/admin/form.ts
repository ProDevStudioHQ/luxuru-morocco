import { redirect, unstable_rethrow } from "next/navigation";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { decimalsFor, parseMajor } from "@/lib/money";
import type { L } from "@/lib/services/settings";

/** Small, strict FormData readers for admin server actions. */
export const str = (fd: FormData, k: string, max = 500) => String(fd.get(k) ?? "").trim().slice(0, max);
export const optStr = (fd: FormData, k: string, max = 500) => str(fd, k, max) || null;
export const bool = (fd: FormData, k: string) => fd.get(k) === "on" || fd.get(k) === "true";
export function int(fd: FormData, k: string, opts: { min?: number; max?: number } = {}): number | null {
  const s = str(fd, k, 20);
  if (s === "") return null;
  const n = Number(s);
  if (!Number.isInteger(n)) throw new AdminInputError(`${k}: whole number expected`);
  if (opts.min !== undefined && n < opts.min) throw new AdminInputError(`${k}: must be ≥ ${opts.min}`);
  if (opts.max !== undefined && n > opts.max) throw new AdminInputError(`${k}: must be ≤ ${opts.max}`);
  return n;
}
export function dec(fd: FormData, k: string): string | null {
  const s = str(fd, k, 20).replace(",", ".");
  if (s === "") return null;
  if (!/^\d+(\.\d+)?$/.test(s)) throw new AdminInputError(`${k}: number expected`);
  return s;
}
/** Money typed in major units of the BASE currency → integer minor units. */
export function money(fd: FormData, k: string): number | null {
  const s = str(fd, k, 30);
  if (s === "") return null;
  const v = parseMajor(s, decimalsFor(env.baseCurrency));
  if (v === null || v < 0) throw new AdminInputError(`${k}: invalid amount`);
  return v;
}
export const loc3 = (fd: FormData, k: string, max = 2000): L => ({ en: str(fd, `${k}.en`, max), fr: str(fd, `${k}.fr`, max), ar: str(fd, `${k}.ar`, max) });
export const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
export function slug(fd: FormData, k = "slug", fallbackFrom?: string): string {
  const s = slugify(str(fd, k, 120) || (fallbackFrom ? str(fd, fallbackFrom, 120) : ""));
  if (!s) throw new AdminInputError("slug: required");
  return s;
}
export const countries = (fd: FormData, k: string) =>
  [...new Set(str(fd, k, 4000).toUpperCase().split(/[\s,;]+/).filter((c) => c === "*" || /^[A-Z]{2}$/.test(c)))];

export class AdminInputError extends Error {}

export async function audit(actorId: string, action: string, entity: string, entityId?: string | null, data?: unknown) {
  await db.auditLog.create({ data: { actorId, action, entity, entityId: entityId ?? null, data: data === undefined ? undefined : JSON.parse(JSON.stringify(data)) } });
}

/** Redirect back with a flash message (shown by <Flash/>). */
export function back(path: string, kind: "ok" | "err", message: string): never {
  const [base, hash] = path.split("#");
  const sep = base.includes("?") ? "&" : "?";
  redirect(`${base}${sep}${kind}=${encodeURIComponent(message.slice(0, 300))}${hash ? `#${hash}` : ""}`);
}

/** Runs an admin mutation and turns validation / unique-constraint errors into flash messages. */
export async function run(path: string, fn: () => Promise<string | void>, okMessage = "Saved"): Promise<never> {
  let msg: string | void;
  try {
    msg = await fn();
  } catch (e) {
    unstable_rethrow(e);
    if (e instanceof AdminInputError) back(path, "err", e.message);
    const code = (e as { code?: string })?.code;
    if (code === "P2002") back(path, "err", "This value must be unique (slug, SKU or code already exists).");
    if (code === "P2003") back(path, "err", "This record is referenced elsewhere and cannot be removed.");
    console.error("[admin]", e);
    back(path, "err", e instanceof Error ? e.message : "Unexpected error");
  }
  back(path, "ok", msg || okMessage);
}
