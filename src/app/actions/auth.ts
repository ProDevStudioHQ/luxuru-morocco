"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { createSession, destroySession, getCurrentUser, hashPassword, revokeAllSessions, verifyLogin } from "@/lib/auth/session";
import { mergeCartOnLogin } from "@/lib/services/cart";
import { mergeWishlistOnLogin } from "@/lib/services/wishlist";
import { sendEmail } from "@/lib/services/email";
import { randomToken, sha256 } from "@/lib/security/tokens";
import { rateLimit } from "@/lib/security/rate-limit";
import { ipKey } from "@/lib/security/request";
import { getDictionary } from "@/lib/i18n";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { addressRule, isCountry, normalizePhone } from "@/lib/countries";
import type { FormState } from "./forms";

const loc = (v: FormDataEntryValue | null): Locale => (isLocale(String(v)) ? (String(v) as Locale) : "en");
/** Only same-site relative redirects are allowed (open-redirect protection). */
const safeNext = (v: FormDataEntryValue | null, fallback: string) => {
  const s = String(v ?? "");
  return s.startsWith("/") && !s.startsWith("//") && !s.includes("\\") ? s : fallback;
};
const PASSWORD = z.string().min(10).max(200);

export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  const locale = loc(fd.get("locale"));
  const d = await getDictionary(locale);
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  if (!rateLimit(await ipKey("login"), 10, 900_000).ok || !rateLimit(`login-email:${sha256(email)}`, 10, 900_000).ok) return { ok: false, message: d.common.tooManyRequests };
  const user = await verifyLogin(email, String(fd.get("password") ?? ""));
  if (!user) return { ok: false, message: d.account.invalidCredentials };
  await mergeCartOnLogin(user.id);
  await mergeWishlistOnLogin(user.id);
  await createSession(user.id);
  redirect(safeNext(fd.get("next"), `/${locale}/account`));
}

export async function registerAction(_: FormState, fd: FormData): Promise<FormState> {
  const locale = loc(fd.get("locale"));
  const d = await getDictionary(locale);
  if (String(fd.get("website") ?? "")) return { ok: false, message: d.common.errorGeneric };
  if (!rateLimit(await ipKey("register"), 5, 3600_000).ok) return { ok: false, message: d.common.tooManyRequests };
  const parsed = z.object({ email: z.email().max(200), password: PASSWORD, confirm: z.string(), firstName: z.string().trim().min(1).max(80), lastName: z.string().trim().max(80).optional() })
    .safeParse({ email: String(fd.get("email") ?? "").trim().toLowerCase(), password: fd.get("password"), confirm: fd.get("confirm"), firstName: fd.get("firstName"), lastName: fd.get("lastName") || undefined });
  if (!parsed.success) {
    const f = Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.path[0] === "password" ? d.account.passwordRules : d.common.required]));
    return { ok: false, errors: f };
  }
  if (parsed.data.password !== parsed.data.confirm) return { ok: false, errors: { confirm: d.account.passwordMismatch } };
  const existing = await db.user.findUnique({ where: { email: parsed.data.email } });
  if (existing) return { ok: false, errors: { email: d.account.emailTaken } };
  const marketing = fd.get("marketing") === "on";
  const user = await db.user.create({
    data: { email: parsed.data.email, passwordHash: await hashPassword(parsed.data.password), firstName: parsed.data.firstName, lastName: parsed.data.lastName, locale, marketingConsent: marketing, consentAt: marketing ? new Date() : null },
  });
  // Attach previous guest orders placed with this e-mail? Not automatically: e-mail ownership is not yet proven.
  await mergeCartOnLogin(user.id);
  await mergeWishlistOnLogin(user.id);
  await createSession(user.id);
  await sendEmail(user.email, "welcome", locale, { name: user.firstName ?? "", url: `${env.siteUrl}/${locale}/account` });
  redirect(safeNext(fd.get("next"), `/${locale}/account`));
}

export async function logoutAction(fd: FormData) {
  await destroySession();
  redirect(`/${loc(fd.get("locale"))}`);
}

export async function forgotPasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const locale = loc(fd.get("locale"));
  const d = await getDictionary(locale);
  if (!rateLimit(await ipKey("forgot"), 5, 3600_000).ok) return { ok: false, message: d.common.tooManyRequests };
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const user = await db.user.findUnique({ where: { email } });
  if (user) {
    const token = randomToken(32);
    await db.passwordResetToken.deleteMany({ where: { userId: user.id } });
    await db.passwordResetToken.create({ data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 3600e3) } });
    await sendEmail(user.email, "passwordReset", locale, { url: `${env.siteUrl}/${locale}/account/reset-password?token=${token}` });
  }
  return { ok: true, message: d.account.resetSent }; // same response either way
}

export async function resetPasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const locale = loc(fd.get("locale"));
  const d = await getDictionary(locale);
  if (!rateLimit(await ipKey("reset"), 10, 3600_000).ok) return { ok: false, message: d.common.tooManyRequests };
  const token = String(fd.get("token") ?? "");
  const pw = PASSWORD.safeParse(fd.get("password"));
  if (!pw.success) return { ok: false, errors: { password: d.account.passwordRules } };
  if (pw.data !== fd.get("confirm")) return { ok: false, errors: { confirm: d.account.passwordMismatch } };
  const rec = await db.passwordResetToken.findUnique({ where: { tokenHash: sha256(token) } });
  if (!rec || rec.usedAt || rec.expiresAt < new Date()) return { ok: false, message: d.account.invalidLink };
  await db.$transaction([
    db.user.update({ where: { id: rec.userId }, data: { passwordHash: await hashPassword(pw.data) } }),
    db.passwordResetToken.update({ where: { id: rec.id }, data: { usedAt: new Date() } }),
  ]);
  await revokeAllSessions(rec.userId);
  return { ok: true, message: d.account.resetDone };
}

export async function updateProfileAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  const locale = loc(fd.get("locale"));
  const d = await getDictionary(locale);
  if (!user) redirect(`/${locale}/account/login`);
  const parsed = z.object({ firstName: z.string().trim().min(1).max(80), lastName: z.string().trim().max(80), phone: z.string().trim().max(30) }).safeParse({ firstName: fd.get("firstName"), lastName: fd.get("lastName") ?? "", phone: fd.get("phone") ?? "" });
  if (!parsed.success) return { ok: false, message: d.common.required };
  const marketing = fd.get("marketing") === "on";
  await db.user.update({ where: { id: user.id }, data: { ...parsed.data, phone: parsed.data.phone ? normalizePhone(parsed.data.phone) ?? parsed.data.phone : null, marketingConsent: marketing, consentAt: marketing && !user.marketingConsent ? new Date() : user.consentAt, locale } });
  const newPw = String(fd.get("newPassword") ?? "");
  if (newPw) {
    if (!(await verifyLogin(user.email, String(fd.get("currentPassword") ?? "")))) return { ok: false, message: d.account.invalidCredentials };
    if (!PASSWORD.safeParse(newPw).success) return { ok: false, message: d.account.passwordRules };
    await db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(newPw) } });
  }
  revalidatePath(`/${locale}/account`, "layout");
  return { ok: true, message: d.account.saved };
}

export async function saveAddressAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  const locale = loc(fd.get("locale"));
  const d = await getDictionary(locale);
  if (!user) redirect(`/${locale}/account/login`);
  const get = (k: string) => String(fd.get(k) ?? "").trim();
  const data = { firstName: get("firstName"), lastName: get("lastName"), company: get("company") || null, line1: get("line1"), line2: get("line2") || null, city: get("city"), region: get("region") || null, postalCode: get("postalCode") || null, country: get("country"), phone: get("phone") || null };
  const errors: Record<string, string> = {};
  for (const k of ["firstName", "lastName", "line1", "city", "country"] as const) if (!data[k]) errors[k] = d.common.required;
  if (data.country && !isCountry(data.country)) errors.country = d.common.required;
  const rule = addressRule(data.country);
  if (rule.postalRequired && !data.postalCode) errors.postalCode = d.common.required;
  if (data.postalCode && rule.postalPattern && !rule.postalPattern.test(data.postalCode)) errors.postalCode = d.checkout.postalCode;
  if (data.phone && !normalizePhone(data.phone)) errors.phone = d.checkout.phone;
  if (Object.keys(errors).length) return { ok: false, errors };
  const id = get("id");
  const isDefault = fd.get("isDefault") === "on";
  if (isDefault) await db.address.updateMany({ where: { userId: user.id }, data: { isDefault: false } });
  if (id) await db.address.updateMany({ where: { id, userId: user.id }, data: { ...data, phone: data.phone ? normalizePhone(data.phone) : null, isDefault } });
  else await db.address.create({ data: { ...data, phone: data.phone ? normalizePhone(data.phone) : null, userId: user.id, isDefault } });
  revalidatePath(`/${locale}/account/addresses`);
  return { ok: true, message: d.account.saved };
}

export async function deleteAddressAction(fd: FormData) {
  const user = await getCurrentUser();
  if (!user) return;
  await db.address.deleteMany({ where: { id: String(fd.get("id")), userId: user.id } });
  revalidatePath(`/${loc(fd.get("locale"))}/account/addresses`);
}

export async function requestReturnAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  const locale = loc(fd.get("locale"));
  const d = await getDictionary(locale);
  if (!user) redirect(`/${locale}/account/login`);
  const order = await db.order.findFirst({ where: { id: String(fd.get("orderId")), userId: user.id, status: { in: ["SHIPPED", "DELIVERED"] } }, include: { items: true } });
  if (!order) return { ok: false, message: d.common.errorGeneric };
  const reason = String(fd.get("reason") ?? "").trim().slice(0, 2000);
  const itemIds = fd.getAll("items").map(String);
  const items = order.items.filter((i) => itemIds.includes(i.id)).map((i) => ({ id: i.id, sku: i.sku, name: i.name, quantity: i.quantity }));
  if (!items.length || reason.length < 5) return { ok: false, message: d.common.required };
  await db.returnRequest.create({ data: { orderId: order.id, userId: user.id, items, reason } });
  if (env.adminNotifyEmail) await sendEmail(env.adminNotifyEmail, "adminMessage", "en", { kind: "return request", from: user.email, body: `${order.number}: ${reason}`, url: `${env.siteUrl}/admin/orders/${order.id}` });
  return { ok: true, message: d.account.returnSent };
}
