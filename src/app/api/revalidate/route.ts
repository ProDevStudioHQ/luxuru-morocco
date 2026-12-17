import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { env } from "@/lib/env";
import { safeEqual } from "@/lib/security/tokens";

/**
 * Called by the separate admin dashboard after it saves something, so the change shows on the site immediately
 * instead of after the 5-minute page cache. Header: `Authorization: Bearer $DASHBOARD_REVALIDATE_SECRET`.
 * Without the secret configured the endpoint is disabled (pages still refresh on their own within 5 minutes).
 */
export async function POST(req: Request) {
  const secret = env.dashboardRevalidateSecret;
  const auth = req.headers.get("authorization") ?? "";
  if (!secret || secret.length < 24 || !safeEqual(auth, `Bearer ${secret}`)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  revalidatePath("/", "layout");
  return NextResponse.json({ revalidated: true, at: new Date().toISOString() });
}
