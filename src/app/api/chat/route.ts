import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { isLocale } from "@/lib/i18n/config";
import { rateLimit } from "@/lib/security/rate-limit";
import { ipKey } from "@/lib/security/request";
import { randomToken, sha256 } from "@/lib/security/tokens";
import { sendEmail } from "@/lib/services/email";
import { getSetting } from "@/lib/services/settings";

/**
 * Visitor side of the shop chat. A conversation belongs to whoever holds the random token in the httpOnly cookie
 * (only its hash is stored), so one visitor can never read another's messages. The team answers in the dashboard.
 */
const COOKIE = "lm_chat";
const DAYS = 60;
const NONE = { active: false, unread: 0, messages: [] };

async function current() {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? db.chatThread.findUnique({ where: { tokenHash: sha256(token) } }) : null;
}

async function state(id: string) {
  const [t, rows] = await Promise.all([
    db.chatThread.findUniqueOrThrow({ where: { id }, select: { visitorUnread: true } }),
    db.chatMessage.findMany({ where: { threadId: id }, orderBy: { createdAt: "desc" }, take: 100 }),
  ]);
  return { active: true, unread: t.visitorUnread, messages: rows.reverse().map((m) => ({ id: m.id, fromStaff: m.fromStaff, body: m.body, at: m.createdAt.toISOString() })) };
}

export async function GET(req: Request) {
  if (!rateLimit(await ipKey("chat-read"), 240, 600_000).ok) return NextResponse.json({ error: "rate" }, { status: 429 });
  const t = await current();
  if (!t) return NextResponse.json(NONE);
  if (new URL(req.url).searchParams.get("seen") && t.visitorUnread > 0) await db.chatThread.update({ where: { id: t.id }, data: { visitorUnread: 0 } });
  return NextResponse.json(await state(t.id), { headers: { "Cache-Control": "no-store" } });
}

const schema = z.object({
  body: z.string().trim().min(1).max(2000),
  name: z.string().trim().max(80).optional(),
  email: z.union([z.literal(""), z.email().max(200)]).optional(),
  locale: z.string().max(5).optional(),
  page: z.string().max(300).optional(),
  website: z.string().max(200).optional(), // honeypot
});

export async function POST(req: Request) {
  // JSON only: a cross-site form cannot send this content type without a CORS preflight (which is refused).
  if (!req.headers.get("content-type")?.startsWith("application/json")) return NextResponse.json({ error: "type" }, { status: 415 });
  if (!(await getSetting("chat")).enabled) return NextResponse.json({ error: "off" }, { status: 404 });
  if (!rateLimit(await ipKey("chat-send"), 20, 300_000).ok) return NextResponse.json({ error: "rate" }, { status: 429 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: parsed.error.issues.some((i) => i.path[0] === "email") ? 422 : 400 });
  const { body, name, email, locale, page, website } = parsed.data;
  if (website) return NextResponse.json(NONE);

  const now = new Date();
  let t = await current();
  if (!t) {
    if (!rateLimit(await ipKey("chat-new"), 5, 3_600_000).ok) return NextResponse.json({ error: "rate" }, { status: 429 });
    const token = randomToken();
    t = await db.chatThread.create({ data: { tokenHash: sha256(token), name: name || null, email: email?.toLowerCase() || null, locale: isLocale(locale ?? "") ? locale! : "en", page: page?.startsWith("/") ? page : null } });
    (await cookies()).set(COOKIE, token, { httpOnly: true, secure: env.isProd, sameSite: "lax", path: "/", maxAge: DAYS * 86400 });
    if (env.adminNotifyEmail) await sendEmail(env.adminNotifyEmail, "adminMessage", "en", { kind: "chat message", from: name || email || "Visitor", body, url: `${env.siteUrl}/admin` }).catch((e) => console.error("[chat] notify failed", e));
  }
  await db.$transaction([
    db.chatMessage.create({ data: { threadId: t.id, fromStaff: false, body } }),
    db.chatThread.update({ where: { id: t.id }, data: { lastMessageAt: now, staffUnread: { increment: 1 }, visitorUnread: 0, status: "OPEN", ...(page?.startsWith("/") ? { page } : {}) } }),
  ]);
  return NextResponse.json(await state(t.id));
}
