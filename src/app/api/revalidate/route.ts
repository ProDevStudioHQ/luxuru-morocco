import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { safeEqual } from "@/lib/security/tokens";

/**
 * Called by the separate admin dashboard after it saves something, so the change shows on the site immediately
 * instead of after the 5-minute page cache. Header: `Authorization: Bearer $DASHBOARD_REVALIDATE_SECRET`.
 * When that variable is not set, the dashboard uses a random token it keeps in the shared database
 * (Setting "dashboard-link"), so the two apps can talk without any extra configuration.
 */
async function acceptedSecrets(): Promise<string[]> {
  const row = await db.setting.findUnique({ where: { key: "dashboard-link" } }).catch(() => null);
  const token = (row?.value as { token?: unknown } | null | undefined)?.token;
  return [env.dashboardRevalidateSecret, token].filter((s): s is string => typeof s === "string" && s.length >= 24);
}

export async function POST(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  if (!auth.startsWith("Bearer ") || !(await acceptedSecrets()).some((s) => safeEqual(auth, `Bearer ${s}`))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  revalidatePath("/", "layout");
  return NextResponse.json({ revalidated: true, at: new Date().toISOString() });
}
