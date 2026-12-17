"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { numericCode, randomToken, sha256 } from "@/lib/security/tokens";
import { rateLimit } from "@/lib/security/rate-limit";
import { ipKey } from "@/lib/security/request";
import { sendEmail } from "@/lib/services/email";
import { getDictionary } from "@/lib/i18n";
import { isLocale, type Locale } from "@/lib/i18n/config";

export type TrackState = { step: "request" | "verify"; number?: string; message?: string; error?: string };

/** Step 1: e-mail a one-time code. The response is identical whether or not the order exists. */
export async function requestLookupCode(_: TrackState, fd: FormData): Promise<TrackState> {
  const locale: Locale = isLocale(String(fd.get("locale"))) ? (String(fd.get("locale")) as Locale) : "en";
  const d = await getDictionary(locale);
  const number = String(fd.get("number") ?? "").trim().toUpperCase().slice(0, 40);
  const email = String(fd.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  if (!rateLimit(await ipKey("track"), 5, 900_000).ok) return { step: "request", error: d.common.tooManyRequests };
  const order = await db.order.findUnique({ where: { number } });
  if (order && order.email === email) {
    const code = numericCode();
    await db.orderLookupCode.deleteMany({ where: { orderId: order.id } });
    await db.orderLookupCode.create({ data: { orderId: order.id, codeHash: sha256(`${order.id}:${code}`), expiresAt: new Date(Date.now() + 15 * 60_000) } });
    await sendEmail(order.email, "orderLookupCode", locale, { number: order.number, code });
  }
  return { step: "verify", number, message: d.account.codeSent };
}

/** Step 2: verify the code (max 5 attempts) and open the order page with a fresh access token. */
export async function verifyLookupCode(prev: TrackState, fd: FormData): Promise<TrackState> {
  const locale: Locale = isLocale(String(fd.get("locale"))) ? (String(fd.get("locale")) as Locale) : "en";
  const d = await getDictionary(locale);
  const number = String(fd.get("number") ?? "").trim().toUpperCase();
  const code = String(fd.get("code") ?? "").replace(/\D/g, "").slice(0, 6);
  if (!rateLimit(await ipKey("track-verify"), 10, 900_000).ok) return { ...prev, error: d.common.tooManyRequests };
  const order = await db.order.findUnique({ where: { number }, include: { lookupCodes: { orderBy: { createdAt: "desc" }, take: 1 } } });
  const rec = order?.lookupCodes[0];
  if (!order || !rec || rec.expiresAt < new Date() || rec.attempts >= 5) return { step: "verify", number, error: d.account.invalidCode };
  if (rec.codeHash !== sha256(`${order.id}:${code}`)) {
    await db.orderLookupCode.update({ where: { id: rec.id }, data: { attempts: { increment: 1 } } });
    return { step: "verify", number, error: d.account.invalidCode };
  }
  await db.orderLookupCode.delete({ where: { id: rec.id } });
  const token = randomToken(24);
  await db.order.update({ where: { id: order.id }, data: { accessTokenHash: sha256(token) } });
  redirect(`/${locale}/checkout/confirmation/${order.number}?t=${token}`);
}
