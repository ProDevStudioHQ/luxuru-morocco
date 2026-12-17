"use server";

import { revalidatePath } from "next/cache";
import type { DiscountType, Incoterm, RateMethod, TaxKind } from "@prisma/client";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/session";
import { getSetting, saveSetting } from "@/lib/services/settings";
import { AdminInputError, audit, bool, countries, dec, int, money, optStr, run, str } from "@/lib/admin/form";

/* ---------- Shipping ---------- */
export async function saveZone(fd: FormData) {
  const u = await requireStaff();
  await run("/admin/shipping", async () => {
    const id = str(fd, "id", 40);
    const list = countries(fd, "countries");
    if (!list.length) throw new AdminInputError("Add at least one ISO country code, or * for rest of world.");
    const incoterm = str(fd, "incoterm") as Incoterm;
    const data = { name: str(fd, "name", 80) || "Zone", countries: list, incoterm: incoterm === "DDP" ? "DDP" as const : "DAP" as const, isActive: bool(fd, "isActive"), sortOrder: int(fd, "sortOrder") ?? 0 };
    if (id) await db.shippingZone.update({ where: { id }, data }); else await db.shippingZone.create({ data });
    await audit(u.id, id ? "update" : "create", "ShippingZone", id || data.name, data);
  });
}
export async function deleteZone(fd: FormData) {
  const u = await requireStaff(true);
  await run("/admin/shipping", async () => { const id = str(fd, "id", 40); await db.shippingZone.delete({ where: { id } }); await audit(u.id, "delete", "ShippingZone", id); return "Zone deleted"; });
}
export async function saveRate(fd: FormData) {
  const u = await requireStaff();
  await run("/admin/shipping", async () => {
    const id = str(fd, "id", 40);
    const method = str(fd, "method") as RateMethod;
    if (!["FLAT", "WEIGHT_BASED", "QUOTE_ONLY", "CARRIER_API"].includes(method)) throw new AdminInputError("Invalid method");
    const minDays = int(fd, "minDays", { min: 0, max: 120 }), maxDays = int(fd, "maxDays", { min: 0, max: 120 });
    if (minDays !== null && maxDays !== null && minDays > maxDays) throw new AdminInputError("Min days must be ≤ max days");
    const price = money(fd, "price") ?? 0;
    if ((method === "FLAT" || method === "WEIGHT_BASED") && price === 0 && !bool(fd, "confirmFree")) throw new AdminInputError("Price is 0. Tick “free shipping intended” to confirm.");
    const data = {
      zoneId: str(fd, "zoneId", 40), name: str(fd, "name", 80) || "Standard", carrier: optStr(fd, "carrier", 40), method, price,
      pricePerKg: money(fd, "pricePerKg") ?? 0, minWeightKg: dec(fd, "minWeightKg") ?? "0", maxWeightKg: dec(fd, "maxWeightKg"),
      freeOverSubtotal: money(fd, "freeOverSubtotal"), minDays, maxDays,
      allowsOversized: bool(fd, "allowsOversized"), allowsFragile: bool(fd, "allowsFragile"), insuranceIncluded: bool(fd, "insuranceIncluded"),
      isActive: bool(fd, "isActive"), isDemo: false, sortOrder: int(fd, "sortOrder") ?? 0,
    };
    // Saving a rate through the admin means a person has set the price: it is no longer seeded demo data.
    if (id) await db.shippingRate.update({ where: { id }, data }); else await db.shippingRate.create({ data });
    await audit(u.id, id ? "update" : "create", "ShippingRate", id || data.name, { ...data });
  });
}
export async function deleteRate(fd: FormData) {
  const u = await requireStaff();
  await run("/admin/shipping", async () => { const id = str(fd, "id", 40); await db.shippingRate.delete({ where: { id } }); await audit(u.id, "delete", "ShippingRate", id); return "Rate deleted"; });
}
export async function saveRestricted(fd: FormData) {
  const u = await requireStaff(true);
  await run("/admin/shipping", async () => {
    const store = await getSetting("store");
    const list = countries(fd, "restricted").filter((c) => c !== "*");
    await saveSetting("store", { ...store, restrictedCountries: list });
    await audit(u.id, "update", "Setting", "store.restrictedCountries", list);
    revalidatePath("/", "layout");
  });
}

/* ---------- Taxes ---------- */
export async function saveTaxRule(fd: FormData) {
  const u = await requireStaff(true);
  await run("/admin/taxes", async () => {
    const id = str(fd, "id", 40);
    const kind = str(fd, "kind") as TaxKind;
    if (!["VAT", "GST", "SALES_TAX", "IMPORT_DUTY", "CUSTOMS_FEE"].includes(kind)) throw new AdminInputError("Invalid kind");
    const country = str(fd, "country", 2).toUpperCase();
    if (!/^[A-Z]{2}$/.test(country)) throw new AdminInputError("Country: ISO 3166 code");
    const rate = dec(fd, "ratePercent") ?? "0";
    if (Number(rate) > 100) throw new AdminInputError("Rate must be ≤ 100%");
    const source = str(fd, "source", 300);
    if (!source) throw new AdminInputError("Enter the source of this rule (official URL or adviser reference). Rules without a source are not accepted.");
    const data = {
      country, region: optStr(fd, "region", 40), name: str(fd, "name", 80) || kind, kind, ratePercent: rate, fixedAmount: money(fd, "fixedAmount"),
      hsCodePrefix: optStr(fd, "hsCodePrefix", 10), thresholdAmount: money(fd, "thresholdAmount"), appliesToShipping: bool(fd, "appliesToShipping"),
      isActive: bool(fd, "isActive"), source, notes: optStr(fd, "notes", 1000),
    };
    if (id) await db.taxRule.update({ where: { id }, data }); else await db.taxRule.create({ data });
    await audit(u.id, id ? "update" : "create", "TaxRule", id || country, data);
  });
}
export async function deleteTaxRule(fd: FormData) {
  const u = await requireStaff(true);
  await run("/admin/taxes", async () => { const id = str(fd, "id", 40); await db.taxRule.delete({ where: { id } }); await audit(u.id, "delete", "TaxRule", id); return "Rule deleted"; });
}

/* ---------- Discounts ---------- */
export async function saveDiscount(fd: FormData) {
  const u = await requireStaff();
  await run("/admin/discounts", async () => {
    const id = str(fd, "id", 40);
    const type = str(fd, "type") as DiscountType;
    if (!["PERCENT", "FIXED", "FREE_SHIPPING"].includes(type)) throw new AdminInputError("Invalid type");
    const value = type === "PERCENT" ? int(fd, "percent", { min: 1, max: 100 }) : type === "FIXED" ? money(fd, "amount") : 0;
    if (value === null) throw new AdminInputError(type === "PERCENT" ? "Enter a percentage" : "Enter an amount");
    const date = (k: string) => { const s = str(fd, k, 20); return s ? new Date(s) : null; };
    const data = { name: str(fd, "name", 120) || "Discount", type, value, minSubtotal: money(fd, "minSubtotal"), startsAt: date("startsAt"), endsAt: date("endsAt"), usageLimit: int(fd, "usageLimit", { min: 1 }), isActive: bool(fd, "isActive") };
    const codes = str(fd, "codes", 2000).toUpperCase().split(/[\s,;]+/).filter(Boolean);
    for (const c of codes) if (!/^[A-Z0-9_-]{3,40}$/.test(c)) throw new AdminInputError(`Invalid code “${c}” (3–40 letters, digits, - or _)`);
    await db.$transaction(async (tx) => {
      const d = id ? await tx.discount.update({ where: { id }, data }) : await tx.discount.create({ data });
      for (const code of codes) await tx.coupon.upsert({ where: { code }, create: { code, discountId: d.id }, update: {} });
    });
    await audit(u.id, id ? "update" : "create", "Discount", id || data.name, { ...data, codes });
  });
}
export async function toggleCoupon(fd: FormData) {
  const u = await requireStaff();
  await run("/admin/discounts", async () => {
    const id = str(fd, "id", 40);
    const c = await db.coupon.findUniqueOrThrow({ where: { id } });
    await db.coupon.update({ where: { id }, data: { isActive: !c.isActive } });
    await audit(u.id, "toggle", "Coupon", id);
  });
}
export async function deleteDiscount(fd: FormData) {
  const u = await requireStaff(true);
  await run("/admin/discounts", async () => { const id = str(fd, "id", 40); await db.discount.delete({ where: { id } }); await audit(u.id, "delete", "Discount", id); return "Discount deleted"; });
}
