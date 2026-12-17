"use server";

import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/session";
import { AdminInputError, audit, optStr, run, str } from "@/lib/admin/form";

/** Approve or reject a trade (B2B) application. The note is shown to the applicant on the trade page. */
export async function reviewTrade(fd: FormData) {
  const user = await requireStaff();
  await run("/admin/trade", async () => {
    const id = str(fd, "id", 40);
    const status = str(fd, "status", 20);
    if (!["PENDING", "APPROVED", "REJECTED"].includes(status)) throw new AdminInputError("Invalid status");
    await db.tradeAccount.update({
      where: { id },
      data: { status: status as "PENDING" | "APPROVED" | "REJECTED", adminNote: optStr(fd, "adminNote", 1000), reviewedAt: status === "PENDING" ? null : new Date() },
    });
    await audit(user.id, "review", "TradeAccount", id, { status });
  });
}
