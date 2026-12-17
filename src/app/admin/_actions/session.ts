"use server";

import { redirect } from "next/navigation";
import { createSession, destroySession, isStaff, verifyLogin } from "@/lib/auth/session";
import { rateLimit } from "@/lib/security/rate-limit";
import { ipKey } from "@/lib/security/request";
import { sha256 } from "@/lib/security/tokens";
import { audit } from "@/lib/admin/form";

export async function adminLoginAction(_: { error?: string }, fd: FormData): Promise<{ error?: string }> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  if (!rateLimit(await ipKey("admin-login"), 8, 900_000).ok || !rateLimit(`admin-login:${sha256(email)}`, 8, 900_000).ok)
    return { error: "Too many attempts. Wait 15 minutes and try again." };
  const user = await verifyLogin(email, String(fd.get("password") ?? ""));
  // Same message for unknown user, wrong password or non-staff account.
  if (!user || !isStaff(user)) return { error: "Incorrect credentials or insufficient permissions." };
  await createSession(user.id);
  await audit(user.id, "login", "User", user.id);
  redirect("/admin");
}

export async function adminLogoutAction() {
  await destroySession();
  redirect("/admin/login");
}
