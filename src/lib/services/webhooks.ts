import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

/**
 * Idempotent webhook processing: each provider event id is stored once (unique constraint).
 * A redelivered event that was already processed is acknowledged without side effects.
 */
export async function processOnce(provider: string, eventId: string, type: string, payload: unknown, handler: () => Promise<"PROCESSED" | "IGNORED">): Promise<{ duplicate: boolean }> {
  let rowId: string;
  try {
    const row = await db.webhookEvent.create({ data: { provider, eventId, type, payload: payload as Prisma.InputJsonValue } });
    rowId = row.id;
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const existing = await db.webhookEvent.findUnique({ where: { provider_eventId: { provider, eventId } } });
      if (existing && existing.status !== "FAILED") return { duplicate: true };
      rowId = existing!.id; // retry a previously failed event
    } else throw e;
  }
  try {
    const status = await handler();
    await db.webhookEvent.update({ where: { id: rowId }, data: { status, processedAt: new Date(), error: null } });
    return { duplicate: false };
  } catch (e) {
    await db.webhookEvent.update({ where: { id: rowId }, data: { status: "FAILED", error: String(e).slice(0, 1000) } });
    throw e;
  }
}
