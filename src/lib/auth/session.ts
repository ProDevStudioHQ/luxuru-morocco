import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import type { Role, User } from "@prisma/client";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { randomToken, sha256 } from "@/lib/security/tokens";

export const SESSION_COOKIE = "lm_session";
const SESSION_DAYS = 30;

export const hashPassword = (pw: string) => bcrypt.hash(pw, 12);
export const verifyPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);

/** Dummy hash so login timing doesn't reveal whether an email exists. */
let dummyHash: string | null = null;
export async function verifyLogin(email: string, password: string): Promise<User | null> {
  const user = await db.user.findUnique({ where: { email: email.toLowerCase().trim() } });
  dummyHash ??= await bcrypt.hash("timing-equaliser", 12);
  const ok = await bcrypt.compare(password, user?.passwordHash ?? dummyHash);
  return user && ok ? user : null;
}

export async function createSession(userId: string) {
  const token = randomToken(32);
  const h = await headers();
  await db.session.create({
    data: { tokenHash: sha256(token), userId, expiresAt: new Date(Date.now() + SESSION_DAYS * 864e5), userAgent: h.get("user-agent")?.slice(0, 200) },
  });
  await db.user.update({ where: { id: userId }, data: { lastLoginAt: new Date() } });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, { httpOnly: true, secure: env.isProd, sameSite: "lax", path: "/", maxAge: SESSION_DAYS * 86400 });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: sha256(token) } });
  jar.delete(SESSION_COOKIE);
}

/** Revoke all sessions of a user (after password reset). */
export const revokeAllSessions = (userId: string) => db.session.deleteMany({ where: { userId } });

export const getCurrentUser = cache(async (): Promise<User | null> => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const s = await db.session.findUnique({ where: { tokenHash: sha256(token) }, include: { user: true } });
    if (!s || s.expiresAt < new Date()) return null;
    return s.user;
  } catch {
    return null;
  }
});

export async function requireUser(locale = "en"): Promise<User> {
  const u = await getCurrentUser();
  if (!u) redirect(`/${locale}/account/login`);
  return u;
}

const STAFF_ROLES: Role[] = ["ADMIN", "STAFF"];
export const isStaff = (u: User | null) => !!u && STAFF_ROLES.includes(u.role);

/** Guards admin pages & actions. ADMIN-only operations pass adminOnly=true. */
export async function requireStaff(adminOnly = false): Promise<User> {
  const u = await getCurrentUser();
  if (!u || !isStaff(u) || (adminOnly && u.role !== "ADMIN")) redirect("/admin/login");
  return u;
}
