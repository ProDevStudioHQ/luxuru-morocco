import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { safeEqual } from "@/lib/security/tokens";
import { refreshExchangeRates } from "@/lib/services/currency";
import { expireUnpaidOrders } from "@/lib/services/orders";
import { sendAbandonedCartReminders } from "@/lib/services/abandoned";

/**
 * Scheduled jobs. Call with header `Authorization: Bearer $CRON_SECRET`.
 *  /api/cron/rates            — refresh exchange rates (daily)
 *  /api/cron/expire-orders    — release stock of unpaid orders (every 15 min)
 *  /api/cron/abandoned-carts  — consented abandoned-cart reminders (hourly)
 */
export async function GET(req: Request, { params }: { params: Promise<{ job: string }> }) {
  const auth = req.headers.get("authorization") ?? "";
  if (!env.cronSecret || !safeEqual(auth, `Bearer ${env.cronSecret}`)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { job } = await params;
  try {
    if (job === "rates") return NextResponse.json(await refreshExchangeRates());
    if (job === "expire-orders") return NextResponse.json({ expired: await expireUnpaidOrders() });
    if (job === "abandoned-carts") return NextResponse.json({ sent: await sendAbandonedCartReminders() });
  } catch (e) {
    console.error(`[cron:${job}]`, e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
  return NextResponse.json({ error: "unknown job" }, { status: 404 });
}
