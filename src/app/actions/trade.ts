"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { getCurrentUser } from "@/lib/auth/session";
import { rateLimit } from "@/lib/security/rate-limit";
import { ipKey } from "@/lib/security/request";
import { sendEmail } from "@/lib/services/email";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { isCountry } from "@/lib/countries";
import type { FormState } from "./forms";
import { BUSINESS_TYPES } from "@/lib/trade";


const loc = (v: FormDataEntryValue | null): Locale => (isLocale(String(v)) ? (String(v) as Locale) : "en");
const isBot = (fd: FormData) => String(fd.get("website_hp") ?? "") !== "";
const pick = (fd: FormData, keys: string[]) => Object.fromEntries(keys.map((k) => [k, String(fd.get(k) ?? "").trim() || undefined]));

const applySchema = z.object({
  companyName: z.string().min(2).max(160),
  businessType: z.enum(BUSINESS_TYPES),
  country: z.string().length(2).refine(isCountry),
  vatNumber: z.string().max(60).optional(),
  website: z.url().max(200).optional(),
  phone: z.string().max(40).optional(),
  projectInfo: z.string().max(3000).optional(),
});

/** B2B: a signed-in customer applies for a trade account (one per user; a rejected one can re-apply). */
export async function applyForTrade(_: FormState, fd: FormData): Promise<FormState> {
  const locale = loc(fd.get("locale"));
  const d = await getDictionary(locale);
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: d.trade.signInFirst };
  if (isBot(fd)) return { ok: true, message: d.trade.applied };
  if (!rateLimit(await ipKey("trade-apply"), 5, 3_600_000).ok) return { ok: false, message: d.common.tooManyRequests };
  const parsed = applySchema.safeParse(pick(fd, Object.keys(applySchema.shape)));
  if (!parsed.success) return { ok: false, errors: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), d.common.required])) };
  const existing = await db.tradeAccount.findUnique({ where: { userId: user.id } });
  if (existing && existing.status !== "REJECTED") return { ok: true, message: d.trade.applied };
  const data = { ...parsed.data, status: "PENDING" as const, adminNote: null, reviewedAt: null };
  await db.tradeAccount.upsert({ where: { userId: user.id }, create: { userId: user.id, ...data }, update: data });
  if (env.adminNotifyEmail) await sendEmail(env.adminNotifyEmail, "adminMessage", "en", { kind: "trade account application", from: `${parsed.data.companyName} (${user.email})`, body: parsed.data.projectInfo ?? "", url: `${env.siteUrl}/admin/trade` });
  revalidatePath(`/${locale}/trade`);
  return { ok: true, message: d.trade.applied };
}

const quoteSchema = z.object({
  productId: z.string().max(40),
  quantity: z.coerce.number().int().min(1).max(100000),
  deadline: z.string().max(60).optional(),
  country: z.string().length(2).refine(isCountry),
  message: z.string().min(10).max(5000),
});

/** B2B: an APPROVED trade account requests a project quote for a product (quantity, deadline, delivery country). */
export async function requestTradeQuote(_: FormState, fd: FormData): Promise<FormState> {
  const locale = loc(fd.get("locale"));
  const d = await getDictionary(locale);
  const user = await getCurrentUser();
  const trade = user ? await db.tradeAccount.findUnique({ where: { userId: user.id } }) : null;
  if (!user || trade?.status !== "APPROVED") return { ok: false, message: d.trade.approvedOnly };
  if (!rateLimit(await ipKey("trade-quote"), 10, 600_000).ok) return { ok: false, message: d.common.tooManyRequests };
  const parsed = quoteSchema.safeParse(pick(fd, Object.keys(quoteSchema.shape)));
  if (!parsed.success) return { ok: false, errors: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), d.common.required])) };
  const product = await db.product.findFirst({ where: { id: parsed.data.productId, status: "PUBLISHED" }, select: { id: true } });
  if (!product) return { ok: false, message: d.common.errorGeneric };
  const q = await db.quoteRequest.create({
    data: {
      type: "TRADE", productId: product.id, userId: user.id,
      name: [user.firstName, user.lastName].filter(Boolean).join(" ") || trade.companyName,
      email: user.email, phone: trade.phone ?? user.phone, country: parsed.data.country, message: parsed.data.message,
      options: { company: trade.companyName, businessType: trade.businessType, vatNumber: trade.vatNumber ?? "", quantity: parsed.data.quantity, deadline: parsed.data.deadline ?? "" },
    },
  });
  if (env.adminNotifyEmail) await sendEmail(env.adminNotifyEmail, "adminMessage", "en", { kind: "trade project quote", from: `${trade.companyName} (${user.email})`, body: `Quantity: ${parsed.data.quantity}\n\n${parsed.data.message}`, url: `${env.siteUrl}/admin/orders?tab=quotes#${q.id}` });
  return { ok: true, message: d.trade.quoteSent };
}
