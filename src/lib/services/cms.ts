import { cache } from "react";
import { db } from "@/lib/db";
import type { Locale } from "@/lib/i18n/config";

export const LEGAL_SLUGS = ["terms", "privacy", "cookies", "shipping", "returns", "customs", "legal-notice"] as const;

export const getPage = cache(async (slug: string, locale: Locale) => {
  try {
    const rows = await db.contentPage.findMany({ where: { slug, isPublished: true, locale: { in: [locale, "en"] } } });
    return rows.find((r) => r.locale === locale) ?? rows.find((r) => r.locale === "en") ?? null;
  } catch {
    return null;
  }
});

export async function listJournal(locale: Locale) {
  const rows = await db.contentPage.findMany({ where: { slug: { startsWith: "journal/" }, isPublished: true, locale: { in: [locale, "en"] } }, orderBy: { createdAt: "desc" } });
  const bySlug = new Map<string, (typeof rows)[number]>();
  for (const r of rows) if (!bySlug.has(r.slug) || r.locale === locale) bySlug.set(r.slug, r);
  return [...bySlug.values()];
}

/** Splits markdown into "## " sections for editorial layouts. */
export function splitSections(body: string): { title: string; body: string }[] {
  const parts = body.split(/^##\s+/m).filter((s) => s.trim());
  return parts.map((p) => {
    const [first, ...rest] = p.split("\n");
    return { title: first.trim(), body: rest.join("\n").trim() };
  });
}
