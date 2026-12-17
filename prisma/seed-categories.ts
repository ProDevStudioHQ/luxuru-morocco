/**
 * Adds the furniture & decoration categories (prisma/data/furniture-categories.ts). Idempotent and non-destructive:
 *  - creates only what is missing (matched by slug), never overwrites names/descriptions an admin has edited;
 *  - never touches existing categories (Moroccan Tables / Moroccan Art) or their slugs;
 *  - a subcategory whose natural slug is already used elsewhere gets the parent prefix (e.g. "living-room-coffee-tables").
 * Also hides the legacy Moroccan Tables / Moroccan Art categories (see retireLegacyCategories).
 * Run: npm run db:seed:categories
 */
import { PrismaClient } from "@prisma/client";
import { FURNITURE_CATEGORIES, slugify } from "./data/furniture-categories";

export async function seedFurnitureCategories(db: PrismaClient) {
  const roots = await db.category.count({ where: { parentId: null } });
  let created = 0;
  for (const [ci, cat] of FURNITURE_CATEGORIES.entries()) {
    let parent = await db.category.findUnique({ where: { slug: cat.slug } });
    if (!parent) {
      parent = await db.category.create({
        data: {
          slug: cat.slug, sortOrder: roots + ci,
          translations: { create: (["en", "fr", "ar"] as const).map((l) => ({ locale: l, name: cat.name[l], description: cat.description[l] })) },
        },
      });
      created++;
    }
    for (const [si, sub] of cat.subs.entries()) {
      const natural = sub.slug ?? slugify(sub.name.en);
      const clash = await db.category.findUnique({ where: { slug: natural }, select: { parentId: true } });
      const slug = clash && clash.parentId !== parent.id ? `${cat.slug}-${natural}` : natural;
      const exists = await db.category.findUnique({ where: { slug } });
      if (exists) continue;
      await db.category.create({
        data: {
          slug, parentId: parent.id, sortOrder: si,
          translations: { create: (["en", "fr", "ar"] as const).map((l) => ({ locale: l, name: sub.name[l] })) },
        },
      });
      created++;
    }
  }
  return created;
}

/** The original two collections, now replaced by the room categories. Hidden (isPublished = false), never deleted. */
export const LEGACY_ROOTS = ["moroccan-tables", "moroccan-art"];

/** Where each demo product goes in the room categories (only demo products are moved; real ones are left alone). */
const DEMO_MOVES: Record<string, string> = {
  "demo-mosaic-coffee-table-terracotta": "living-room-coffee-tables",
  "demo-zellige-round-table-forest": "living-room-coffee-tables",
  "demo-zellige-round-table-cobalt": "side-tables",
  "demo-hammered-brass-tray-table": "side-tables",
  "demo-custom-zellige-table": "console-tables",
  "demo-cedar-zellige-dining-table": "dining-room-dining-tables",
  "demo-abstract-composition-cobalt": "wall-art",
  "demo-medina-arches-canvas": "wall-art",
  "demo-desert-dunes-painting": "wall-art",
};

/**
 * Switches the storefront to the room categories: moves demo products, then hides the legacy categories and
 * their subcategories. Reversible: re-publish them in Admin → Categories. Real (non-demo) products in a legacy
 * category are NOT moved — they are reported so an admin can choose their new category.
 */
export async function retireLegacyCategories(db: PrismaClient) {
  const targets = await db.category.findMany({ where: { slug: { in: [...new Set(Object.values(DEMO_MOVES))] } }, select: { id: true, slug: true } });
  const idOf = new Map(targets.map((t) => [t.slug, t.id]));
  let moved = 0;
  for (const [slug, to] of Object.entries(DEMO_MOVES)) {
    const categoryId = idOf.get(to);
    if (!categoryId) continue;
    moved += (await db.product.updateMany({ where: { slug, isDemo: true }, data: { categoryId } })).count;
  }
  const legacy = await db.category.findMany({ where: { OR: [{ slug: { in: LEGACY_ROOTS } }, { parent: { slug: { in: LEGACY_ROOTS } } }] }, select: { id: true } });
  const ids = legacy.map((c) => c.id);
  const hidden = (await db.category.updateMany({ where: { id: { in: ids }, isPublished: true }, data: { isPublished: false } })).count;
  const stranded = await db.product.findMany({ where: { categoryId: { in: ids }, isDemo: false }, select: { slug: true } });
  return { moved, hidden, stranded: stranded.map((p) => p.slug) };
}

if (process.argv[1]?.replace(/\\/g, "/").endsWith("prisma/seed-categories.ts")) {
  const db = new PrismaClient();
  seedFurnitureCategories(db)
    .then(async (n) => {
      console.log(`Furniture categories: ${n} created (existing ones left untouched).`);
      const r = await retireLegacyCategories(db);
      console.log(`Demo products moved: ${r.moved}. Legacy categories hidden: ${r.hidden}.`);
      if (r.stranded.length) console.log(`Real products still in a hidden category (choose a new one in Admin): ${r.stranded.join(", ")}`);
    })
    .catch((e) => { console.error(e); process.exitCode = 1; })
    .finally(() => db.$disconnect());
}
