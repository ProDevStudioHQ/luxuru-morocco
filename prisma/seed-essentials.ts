/**
 * Runs every time the website starts (see Dockerfile). Fills in pages and currencies only when there are NONE,
 * so nothing you edited, hid or deleted ever comes back.
 * Run by hand: npm run db:seed:essentials
 */
import { PrismaClient } from "@prisma/client";
import { seedContent, seedCurrencies } from "./data/essentials";

const db = new PrismaClient();

async function main() {
  if ((await db.contentPage.count()) === 0) { await seedContent(db); console.log("Starting pages added (About, legal templates, journal)."); }
  if ((await db.currency.count()) === 0) { await seedCurrencies(db); console.log("Currencies added."); }
}

main().catch((e) => { console.error("[seed-essentials]", e); process.exitCode = 1; }).finally(() => db.$disconnect());
