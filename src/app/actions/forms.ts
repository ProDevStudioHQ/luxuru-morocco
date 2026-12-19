"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { randomToken, sha256 } from "@/lib/security/tokens";
import { rateLimit } from "@/lib/security/rate-limit";
import { clientIp, ipKey } from "@/lib/security/request";
import { verifyHuman } from "@/lib/security/turnstile";
import { sendEmail } from "@/lib/services/email";
import { getCurrentUser } from "@/lib/auth/session";
import { trackServer } from "@/lib/services/analytics";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { isCountry } from "@/lib/countries";

export type FormState = { ok?: boolean; message?: string; errors?: Record<string, string> };
const loc = (v: FormDataEntryValue | null): Locale => (isLocale(String(v)) ? (String(v) as Locale) : "en");
const isBot = (fd: FormData) => String(fd.get("website") ?? "") !== ""; // honeypot

export async function subscribeNewsletter(_: FormState, fd: FormData): Promise<FormState> {
  const locale = loc(fd.get("locale"));
  const d = await getDictionary(locale);
  if (isBot(fd)) return { ok: true, message: d.newsletter.checkInbox };
  if (!rateLimit(await ipKey("newsletter"), 5, 600_000).ok) return { ok: false, message: d.common.tooManyRequests };
  const email = z.email().safeParse(String(fd.get("email") ?? "").trim().toLowerCase());
  if (!email.success) return { ok: false, errors: { email: d.newsletter.invalidEmail } };
  if (fd.get("consent") !== "on") return { ok: false, errors: { consent: d.newsletter.consentRequired } };
  const token = randomToken(24);
  const existing = await db.newsletterSubscriber.findUnique({ where: { email: email.data } });
  if (existing?.status === "CONFIRMED") return { ok: true, message: d.newsletter.checkInbox }; // do not reveal subscription status
  await db.newsletterSubscriber.upsert({
    where: { email: email.data },
    create: { email: email.data, locale, tokenHash: sha256(token), consentText: d.newsletter.consent, status: "PENDING" },
    update: { locale, tokenHash: sha256(token), consentText: d.newsletter.consent, consentAt: new Date(), status: "PENDING" },
  });
  await sendEmail(email.data, "newsletterConfirm", locale, { url: `${env.siteUrl}/${locale}/newsletter/confirm?token=${token}` });
  await trackServer({ type: "newsletter_subscribe" });
  return { ok: true, message: d.newsletter.checkInbox };
}

const contactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.email().max(200),
  phone: z.string().trim().max(40).optional(),
  subject: z.string().trim().min(2).max(160),
  message: z.string().trim().min(10).max(5000),
  productId: z.string().max(40).optional(),
});

export async function submitContact(_: FormState, fd: FormData): Promise<FormState> {
  const locale = loc(fd.get("locale"));
  const d = await getDictionary(locale);
  if (isBot(fd)) return { ok: true, message: d.contact.sent };
  if (!rateLimit(await ipKey("contact"), 5, 600_000).ok) return { ok: false, message: d.common.tooManyRequests };
  if (!(await verifyHuman(fd.get("cf-turnstile-response") as string | null, await clientIp()))) return { ok: false, message: d.common.errorGeneric };
  const parsed = contactSchema.safeParse(Object.fromEntries([...fd.entries()].filter(([k]) => k in contactSchema.shape).map(([k, v]) => [k, String(v) || undefined])));
  if (!parsed.success) return { ok: false, errors: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), d.common.required])) };
  const m = await db.contactMessage.create({ data: { ...parsed.data, email: parsed.data.email.toLowerCase() } });
  if (env.adminNotifyEmail) await sendEmail(env.adminNotifyEmail, "adminMessage", "en", { kind: "contact message", from: parsed.data.name, body: `${parsed.data.subject}\n\n${parsed.data.message}`, url: `${env.siteUrl}/admin/content?tab=messages#${m.id}` });
  return { ok: true, message: d.contact.sent };
}

const SIZE_FIELDS = ["Width", "Depth", "Height", "Diameter"] as const;
const quoteSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.email().max(200),
  phone: z.string().trim().max(40).optional(),
  country: z.string().length(2).refine(isCountry),
  message: z.string().trim().min(10).max(5000),
  productId: z.string().max(40).optional(),
  type: z.enum(["CUSTOM_PRODUCT", "SHIPPING"]).default("CUSTOM_PRODUCT"),
});

/** Bespoke product or special-delivery quotation request. */
export async function submitQuote(_: FormState, fd: FormData): Promise<FormState> {
  const locale = loc(fd.get("locale"));
  const d = await getDictionary(locale);
  if (isBot(fd)) return { ok: true, message: d.product.quoteSent };
  if (!rateLimit(await ipKey("quote"), 5, 600_000).ok) return { ok: false, message: d.common.tooManyRequests };
  const raw = Object.fromEntries([...fd.entries()].filter(([k]) => k in quoteSchema.shape).map(([k, v]) => [k, String(v) || undefined]));
  // "Need another size?" on a product page: the sizes are the request, so a message is optional.
  if (fd.get("customSize") === "1") {
    const sizes = SIZE_FIELDS.map((k) => [k, String(fd.get(`opt_${k} (cm)`) ?? "").trim().replace(",", ".")] as const).filter(([, v]) => v);
    if (!sizes.length || sizes.some(([, v]) => !/^\d{1,4}(\.\d)?$/.test(v) || Number(v) < 1 || Number(v) > 1000)) return { ok: false, message: d.product.sizeNeeded };
    const p = raw.productId ? await db.product.findFirst({ where: { id: raw.productId, status: "PUBLISHED" }, select: { allowCustomSize: true } }) : null;
    if (!p?.allowCustomSize) return { ok: false, message: d.common.errorGeneric };
    raw.message = [`Custom size: ${sizes.map(([k, v]) => `${k} ${v} cm`).join(", ")}`, raw.message].filter(Boolean).join("\n\n");
  }
  const parsed = quoteSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, errors: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), d.common.required])) };
  const options: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (k.startsWith("opt_") && String(v).trim()) options[k.slice(4).slice(0, 60)] = String(v).slice(0, 300);
  // Signed-in customers see the request (and the team's reply) under Account → My quotes.
  const user = await getCurrentUser();
  const q = await db.quoteRequest.create({ data: { ...parsed.data, email: parsed.data.email.toLowerCase(), options, userId: user?.id } });
  if (env.adminNotifyEmail) await sendEmail(env.adminNotifyEmail, "adminMessage", "en", { kind: "quotation request", from: parsed.data.name, body: parsed.data.message, url: `${env.siteUrl}/admin/orders?tab=quotes#${q.id}` });
  return { ok: true, message: d.product.quoteSent };
}
