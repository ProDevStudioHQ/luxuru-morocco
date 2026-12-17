/**
 * Creates or promotes a staff account.
 *   npm run admin:create -- --email you@example.com [--role ADMIN|STAFF] [--name "First Last"]
 * The password is read from the ADMIN_PASSWORD environment variable or prompted for (never passed on the command line).
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

const db = new PrismaClient();
const arg = (k: string) => { const i = process.argv.indexOf(`--${k}`); return i > -1 ? process.argv[i + 1] : undefined; };

async function main() {
  const email = (arg("email") ?? "").trim().toLowerCase();
  const role = (arg("role") ?? "ADMIN").toUpperCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Usage: npm run admin:create -- --email you@example.com [--role ADMIN|STAFF]");
  if (!["ADMIN", "STAFF"].includes(role)) throw new Error("--role must be ADMIN or STAFF");
  let password = process.env.ADMIN_PASSWORD ?? "";
  const existing = await db.user.findUnique({ where: { email } });
  if (!existing && !password) {
    const rl = createInterface({ input: stdin, output: stdout });
    password = await rl.question("Password (min 12 characters): ");
    rl.close();
  }
  if (!existing && password.length < 12) throw new Error("Password must be at least 12 characters.");
  const [firstName, ...rest] = (arg("name") ?? "").split(" ");
  if (existing) {
    await db.user.update({ where: { email }, data: { role: role as "ADMIN" | "STAFF", ...(password ? { passwordHash: await bcrypt.hash(password, 12) } : {}) } });
    await db.session.deleteMany({ where: { userId: existing.id } });
    console.log(`Updated ${email} → ${role}${password ? " (password changed)" : ""}.`);
  } else {
    await db.user.create({ data: { email, role: role as "ADMIN" | "STAFF", passwordHash: await bcrypt.hash(password, 12), firstName: firstName || null, lastName: rest.join(" ") || null } });
    console.log(`Created ${role} ${email}. Sign in at /admin/login.`);
  }
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); }).finally(() => db.$disconnect());
