"use server";

import { db } from "@/lib/db";
import { requireStaff, revokeAllSessions } from "@/lib/auth/session";
import { AdminInputError, audit, run, str } from "@/lib/admin/form";

export async function setRole(fd: FormData) {
  const me = await requireStaff(true);
  await run("/admin/customers", async () => {
    const id = str(fd, "id", 40);
    const role = str(fd, "role", 10);
    if (!["CUSTOMER", "STAFF", "ADMIN"].includes(role)) throw new AdminInputError("Invalid role");
    if (id === me.id) throw new AdminInputError("You cannot change your own role.");
    await db.user.update({ where: { id }, data: { role: role as never } });
    await revokeAllSessions(id);
    await audit(me.id, "role", "User", id, { role });
    return "Role updated; the user must sign in again.";
  });
}
