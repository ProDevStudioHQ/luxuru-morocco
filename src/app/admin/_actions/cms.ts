"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/session";
import { isLocale } from "@/lib/i18n/config";
import { baseDictionary, flattenDictionary } from "@/lib/i18n";
import { getSetting, saveSetting, type HomepageSettings } from "@/lib/services/settings";
import { refreshExchangeRates } from "@/lib/services/currency";
import { storeImage } from "@/lib/services/storage";
import { AdminInputError, audit, bool, int, loc3, optStr, run, str } from "@/lib/admin/form";

const revalidateStore = () => revalidatePath("/", "layout");

/* ---------- Reviews ---------- */
export async function moderateReview(fd: FormData) {
  const u = await requireStaff();
  await run("/admin/reviews", async () => {
    const id = str(fd, "id", 40), op = str(fd, "op", 10);
    if (op === "delete") await db.review.delete({ where: { id } });
    else if (op === "APPROVED" || op === "REJECTED") await db.review.update({ where: { id }, data: { status: op } });
    else throw new AdminInputError("Invalid action");
    await audit(u.id, op, "Review", id);
    revalidateStore();
  });
}

/* ---------- Content pages ---------- */
export async function savePage(fd: FormData) {
  const u = await requireStaff();
  const back = "/admin/content";
  await run(back, async () => {
    const id = str(fd, "id", 40);
    const locale = str(fd, "locale", 2);
    if (!isLocale(locale)) throw new AdminInputError("Invalid language");
    const slug = str(fd, "slug", 120).toLowerCase().replace(/[^a-z0-9/-]/g, "-").replace(/^\/+|\/+$/g, "");
    if (!slug) throw new AdminInputError("Slug is required (use journal/my-article for journal posts)");
    const data = { slug, locale, title: str(fd, "title", 200), body: str(fd, "body", 100_000), seoTitle: optStr(fd, "seoTitle", 70), seoDescription: optStr(fd, "seoDescription", 170), isPublished: bool(fd, "isPublished"), needsReview: bool(fd, "needsReview") };
    if (!data.title) throw new AdminInputError("Title is required");
    if (id) await db.contentPage.update({ where: { id }, data }); else await db.contentPage.create({ data });
    await audit(u.id, id ? "update" : "create", "ContentPage", id || `${slug}:${locale}`, { needsReview: data.needsReview });
    revalidateStore();
  });
}
export async function deletePage(fd: FormData) {
  const u = await requireStaff(true);
  await run("/admin/content", async () => { const id = str(fd, "id", 40); await db.contentPage.delete({ where: { id } }); await audit(u.id, "delete", "ContentPage", id); revalidateStore(); return "Page deleted"; });
}
export async function setMessageStatus(fd: FormData) {
  await requireStaff();
  await run("/admin/content?tab=messages", async () => {
    const status = str(fd, "status", 10);
    if (!["NEW", "READ", "REPLIED", "SPAM"].includes(status)) throw new AdminInputError("Invalid status");
    await db.contactMessage.update({ where: { id: str(fd, "id", 40) }, data: { status } });
  });
}

/* ---------- Homepage ---------- */
async function img(fd: FormData, key: string, folder = "content"): Promise<string> {
  const f = fd.get(`${key}File`);
  if (f instanceof File && f.size > 0) return (await storeImage(f, folder)).url;
  return str(fd, key, 500);
}
export async function saveHomepage(fd: FormData) {
  const u = await requireStaff();
  await run("/admin/homepage", async () => {
    const cur = await getSetting("homepage");
    const n = (k: string) => int(fd, k, { min: 0, max: 12 }) ?? 0;
    const next: HomepageSettings = {
      // Fields edited only in the dashboard (order, categories, questions, slideshow) are kept.
      ...cur,
      hero: {
        ...cur.hero,
        imageUrl: await img(fd, "hero.imageUrl"), imageAlt: loc3(fd, "hero.imageAlt"), eyebrow: loc3(fd, "hero.eyebrow"), title: loc3(fd, "hero.title"), subtitle: loc3(fd, "hero.subtitle"),
        secondary: loc3(fd, "hero.secondary"), primaryHref: str(fd, "hero.primaryHref"), secondaryHref: str(fd, "hero.secondaryHref"), primaryLabel: loc3(fd, "hero.primaryLabel"), secondaryLabel: loc3(fd, "hero.secondaryLabel"),
      },
      collections: (await Promise.all(Array.from({ length: n("collections.count") }, async (_, i) => ({
        categorySlug: str(fd, `collections.${i}.categorySlug`, 120), title: loc3(fd, `collections.${i}.title`), description: loc3(fd, `collections.${i}.description`), imageUrl: await img(fd, `collections.${i}.imageUrl`),
      })))).filter((c) => c.categorySlug && c.title.en),
      featuredProductSlugs: str(fd, "featuredProductSlugs", 2000).split(/[\s,]+/).filter(Boolean).slice(0, 24),
      craft: {
        title: loc3(fd, "craft.title"), body: loc3(fd, "craft.body"), imageUrl: await img(fd, "craft.imageUrl"), imageAlt: loc3(fd, "craft.imageAlt"),
        details: Array.from({ length: n("craft.count") }, (_, i) => ({ title: loc3(fd, `craft.${i}.title`), body: loc3(fd, `craft.${i}.body`) })).filter((d) => d.title.en),
      },
      gallery: (await Promise.all(Array.from({ length: n("gallery.count") }, async (_, i) => ({ imageUrl: await img(fd, `gallery.${i}.imageUrl`), alt: loc3(fd, `gallery.${i}.alt`), productSlug: optStr(fd, `gallery.${i}.productSlug`, 120) ?? undefined })))).filter((g) => g.imageUrl),
      why: Array.from({ length: n("why.count") }, (_, i) => ({ title: loc3(fd, `why.${i}.title`), body: loc3(fd, `why.${i}.body`) })).filter((w) => w.title.en),
      social: (await Promise.all(Array.from({ length: n("social.count") }, async (_, i) => ({ imageUrl: await img(fd, `social.${i}.imageUrl`), alt: loc3(fd, `social.${i}.alt`), href: optStr(fd, `social.${i}.href`, 500) ?? undefined })))).filter((g) => g.imageUrl),
      promo: { enabled: bool(fd, "promo.enabled"), title: loc3(fd, "promo.title"), body: loc3(fd, "promo.body"), href: str(fd, "promo.href"), imageUrl: await img(fd, "promo.imageUrl") },
    };
    await saveSetting("homepage", next);
    await audit(u.id, "update", "Setting", "homepage", { previousHero: cur.hero.title.en });
    revalidateStore();
    return "Homepage saved";
  });
}

/* ---------- Settings (brand, contact, social, announcement, store, about) ---------- */
export async function saveSettings(fd: FormData) {
  const u = await requireStaff(true);
  await run("/admin/settings", async () => {
    const [brand, store, about] = await Promise.all([getSetting("brand"), getSetting("store"), getSetting("about")]);
    const logo = fd.get("brand.logoFile");
    const logoUrl = logo instanceof File && logo.size > 0 ? (await storeImage(logo, "brand")).url : str(fd, "brand.logoUrl", 500) || null;
    const email = str(fd, "contact.email", 200);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AdminInputError("Contact email is invalid");
    const display = str(fd, "store.defaultDisplayCurrency", 3).toUpperCase() || store.defaultDisplayCurrency;
    await saveSetting("brand", { ...brand, name: str(fd, "brand.name", 80) || brand.name, logoUrl, tagline: loc3(fd, "brand.tagline", 200), description: loc3(fd, "brand.description", 600),
      legalName: str(fd, "brand.legalName", 200), registration: str(fd, "brand.registration", 200), taxId: str(fd, "brand.taxId", 100), address: str(fd, "brand.address", 500) });
    await saveSetting("contact", { email, phone: str(fd, "contact.phone", 40), whatsapp: str(fd, "contact.whatsapp", 40).replace(/[^\d+]/g, ""), hours: loc3(fd, "contact.hours", 300), address: str(fd, "contact.address", 500) });
    const url = (k: string) => { const v = str(fd, k, 300); if (v && !/^https:\/\//.test(v)) throw new AdminInputError(`${k}: must start with https://`); return v; };
    await saveSetting("social", { instagram: url("social.instagram"), facebook: url("social.facebook"), pinterest: url("social.pinterest"), tiktok: url("social.tiktok"), youtube: url("social.youtube") });
    await saveSetting("announcement", { ...(await getSetting("announcement")), enabled: bool(fd, "announcement.enabled"), text: loc3(fd, "announcement.text", 200), href: str(fd, "announcement.href", 300) });
    await saveSetting("store", { ...store, defaultDisplayCurrency: display, lowStockThreshold: int(fd, "store.lowStockThreshold", { min: 0, max: 1000 }) ?? store.lowStockThreshold,
      returnsWindowDays: int(fd, "store.returnsWindowDays", { min: 0, max: 365 }), analyticsEnabled: bool(fd, "store.analyticsEnabled"), abandonedCartHours: int(fd, "store.abandonedCartHours", { min: 1, max: 168 }) ?? store.abandonedCartHours });
    const aboutHero = fd.get("about.heroFile");
    await saveSetting("about", { ...about, heroImageUrl: aboutHero instanceof File && aboutHero.size > 0 ? (await storeImage(aboutHero, "content")).url : str(fd, "about.heroImageUrl", 500) || about.heroImageUrl,
      sectionImages: str(fd, "about.sectionImages", 3000).split(/\s+/).filter(Boolean).slice(0, 12) });
    await audit(u.id, "update", "Setting", "general");
    revalidateStore();
  });
}

/* ---------- Languages ---------- */
export async function saveTranslation(fd: FormData) {
  const u = await requireStaff();
  const back = str(fd, "back", 300);
  await run(back.startsWith("/admin/languages") ? back : "/admin/languages", async () => {
    const locale = str(fd, "locale", 2), key = str(fd, "key", 200);
    if (!isLocale(locale)) throw new AdminInputError("Invalid language");
    const known = flattenDictionary(baseDictionary(locale));
    if (!(key in known)) throw new AdminInputError("Unknown key");
    const value = String(fd.get("value") ?? "").slice(0, 2000);
    if (!value.trim() || value === known[key]) await db.translation.deleteMany({ where: { locale, key } });
    else await db.translation.upsert({ where: { locale_key: { locale, key } }, create: { locale, key, value }, update: { value } });
    await audit(u.id, "update", "Translation", `${locale}:${key}`);
    revalidateStore();
    return "Text updated";
  });
}

/* ---------- Currencies ---------- */
export async function saveCurrency(fd: FormData) {
  const u = await requireStaff(true);
  await run("/admin/currencies", async () => {
    const code = str(fd, "code", 3).toUpperCase();
    if (!/^[A-Z]{3}$/.test(code)) throw new AdminInputError("ISO 4217 code expected");
    const data = { name: str(fd, "name", 60) || code, decimals: int(fd, "decimals", { min: 0, max: 3 }) ?? 2, enabled: bool(fd, "enabled"), sortOrder: int(fd, "sortOrder") ?? 0 };
    await db.currency.upsert({ where: { code }, create: { code, ...data }, update: data });
    await audit(u.id, "update", "Currency", code, data);
    revalidateStore();
  });
}
export async function refreshRatesAction() {
  const u = await requireStaff(true);
  await run("/admin/currencies", async () => {
    const r = await refreshExchangeRates();
    await audit(u.id, "refresh", "Currency", null, r);
    revalidateStore();
    return `Rates updated from ${r.source}: ${r.updated.join(", ") || "none"}${r.missing.length ? `. Not available: ${r.missing.join(", ")}` : ""}`;
  });
}

