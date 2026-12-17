import { NextResponse } from "next/server";
import { CLIENT_EVENTS, trackServer, type ClientEvent } from "@/lib/services/analytics";
import { rateLimit } from "@/lib/security/rate-limit";
import { ipKey, geoCountry } from "@/lib/security/request";
import { getSetting } from "@/lib/services/settings";

/** Consent-gated beacon (the client only sends after analytics consent). Purchases are not accepted here. */
export async function POST(req: Request) {
  if (!rateLimit(await ipKey("beacon"), 120, 60_000).ok) return new NextResponse(null, { status: 429 });
  if (!(await getSetting("store")).analyticsEnabled) return new NextResponse(null, { status: 204 });
  const body = (await req.json().catch(() => null)) as { type?: string; sessionId?: string; productId?: string; meta?: Record<string, unknown> } | null;
  if (!body?.type || !(CLIENT_EVENTS as readonly string[]).includes(body.type)) return new NextResponse(null, { status: 400 });
  await trackServer({
    type: body.type as ClientEvent, sessionId: body.sessionId?.slice(0, 64), productId: typeof body.productId === "string" ? body.productId.slice(0, 40) : null,
    country: await geoCountry(), meta: body.meta && JSON.stringify(body.meta).length < 1000 ? body.meta : undefined,
  });
  return new NextResponse(null, { status: 204 });
}
