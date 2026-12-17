/**
 * Development seed. Idempotent (upserts by slug / code).
 *
 * What it creates
 *  - Catalog structure (categories, collections) in EN / FR / AR.
 *  - DEMO products (isDemo = true, illustrated SVG images under /demo) so the storefront can be explored.
 *    They show a "Demo" badge, are noindexed and cannot be bought in production.
 *  - Currencies (rates are NOT invented: the /api/cron/rates job fetches them).
 *  - Shipping zones with "manual quotation" rates and, only when SEED_DEMO_SHIPPING=true,
 *    clearly flagged demo flat rates for end-to-end testing.
 *  - Legal page TEMPLATES flagged needsReview, and the About page.
 *
 * What it deliberately does NOT create
 *  - Tax or duty rules (must come from official sources / your customs adviser).
 *  - Company facts, certifications, partnerships, founding dates.
 *  - Admin users (use `npm run admin:create`).
 */
import { PrismaClient, type ProductType } from "@prisma/client";
import { retireLegacyCategories, seedFurnitureCategories } from "./seed-categories";

const db = new PrismaClient();
const BASE = (process.env.BASE_CURRENCY ?? "EUR").toUpperCase();
type T3 = { en: string; fr: string; ar: string };
const t3 = (en: string, fr: string, ar: string): T3 => ({ en, fr, ar });

/* ------------------------------------------------------------------ categories */
const CATEGORIES: { slug: string; name: T3; desc?: T3; children: { slug: string; name: T3 }[] }[] = [
  {
    slug: "moroccan-tables",
    name: t3("Moroccan Tables", "Tables marocaines", "طاولات مغربية"),
    desc: t3(
      "Handcrafted tables inspired by the timeless art of Moroccan design — zellige, mosaic, brass and carved wood.",
      "Des tables façonnées à la main, inspirées de l'art intemporel du design marocain — zellige, mosaïque, laiton et bois sculpté.",
      "طاولات مصنوعة يدويًا مستوحاة من الفن المغربي الخالد — زليج وفسيفساء ونحاس وخشب منحوت.",
    ),
    children: [
      { slug: "zellige-tables", name: t3("Zellige Tables", "Tables en zellige", "طاولات الزليج") },
      { slug: "mosaic-tables", name: t3("Mosaic Tables", "Tables en mosaïque", "طاولات الفسيفساء") },
      { slug: "round-tables", name: t3("Round Tables", "Tables rondes", "طاولات دائرية") },
      { slug: "coffee-tables", name: t3("Coffee Tables", "Tables basses", "طاولات القهوة") },
      { slug: "dining-tables", name: t3("Dining Tables", "Tables à manger", "طاولات الطعام") },
      { slug: "brass-tables", name: t3("Brass Tables", "Tables en laiton", "طاولات نحاسية") },
      { slug: "wooden-tables", name: t3("Wooden Tables", "Tables en bois", "طاولات خشبية") },
      { slug: "custom-tables", name: t3("Custom Tables", "Tables sur mesure", "طاولات حسب الطلب") },
    ],
  },
  {
    slug: "moroccan-art",
    name: t3("Moroccan Art", "Art marocain", "فن مغربي"),
    desc: t3(
      "Artwork celebrating the colours, forms and spirit of Morocco.",
      "Des œuvres qui célèbrent les couleurs, les formes et l'esprit du Maroc.",
      "أعمال فنية تحتفي بألوان المغرب وأشكاله وروحه.",
    ),
    children: [
      { slug: "traditional-moroccan-paintings", name: t3("Traditional Moroccan Paintings", "Peintures marocaines traditionnelles", "لوحات مغربية تقليدية") },
      { slug: "contemporary-moroccan-art", name: t3("Contemporary Moroccan Art", "Art marocain contemporain", "فن مغربي معاصر") },
      { slug: "abstract-artwork", name: t3("Abstract Artwork", "Œuvres abstraites", "أعمال تجريدية") },
      { slug: "canvas-paintings", name: t3("Canvas Paintings", "Peintures sur toile", "لوحات على القماش") },
      { slug: "handmade-wall-art", name: t3("Handmade Wall Art", "Art mural fait main", "فن جداري يدوي") },
      { slug: "exclusive-art-collections", name: t3("Exclusive Art Collections", "Collections d'art exclusives", "مجموعات فنية حصرية") },
    ],
  },
];

async function seedCategories() {
  const ids: Record<string, string> = {};
  let order = 0;
  for (const root of CATEGORIES) {
    const r = await db.category.upsert({ where: { slug: root.slug }, create: { slug: root.slug, sortOrder: order++, imageUrl: root.slug === "moroccan-tables" ? "/demo/collection-tables.svg" : "/demo/collection-art.svg" }, update: {} });
    ids[root.slug] = r.id;
    for (const l of ["en", "fr", "ar"] as const)
      await db.categoryTranslation.upsert({ where: { categoryId_locale: { categoryId: r.id, locale: l } }, create: { categoryId: r.id, locale: l, name: root.name[l], description: root.desc?.[l] }, update: {} });
    let co = 0;
    for (const ch of root.children) {
      const c = await db.category.upsert({ where: { slug: ch.slug }, create: { slug: ch.slug, parentId: r.id, sortOrder: co++ }, update: {} });
      ids[ch.slug] = c.id;
      for (const l of ["en", "fr", "ar"] as const)
        await db.categoryTranslation.upsert({ where: { categoryId_locale: { categoryId: c.id, locale: l } }, create: { categoryId: c.id, locale: l, name: ch.name[l] }, update: {} });
    }
  }
  return ids;
}

async function seedCollections() {
  const cols = [
    { slug: "signature-zellige", name: t3("Signature Zellige", "Zellige Signature", "زليج التوقيع"), desc: t3("Demo collection — a curated selection of zellige pieces.", "Collection de démonstration — une sélection de pièces en zellige.", "مجموعة تجريبية — مختارات من قطع الزليج.") },
    { slug: "atelier-canvas", name: t3("Atelier Canvas", "Toiles d'atelier", "لوحات المرسم"), desc: t3("Demo collection — paintings on canvas.", "Collection de démonstration — peintures sur toile.", "مجموعة تجريبية — لوحات على القماش.") },
  ];
  const ids: Record<string, string> = {};
  for (const [i, c] of cols.entries()) {
    const r = await db.collection.upsert({ where: { slug: c.slug }, create: { slug: c.slug, sortOrder: i }, update: {} });
    ids[c.slug] = r.id;
    for (const l of ["en", "fr", "ar"] as const)
      await db.collectionTranslation.upsert({ where: { collectionId_locale: { collectionId: r.id, locale: l } }, create: { collectionId: r.id, locale: l, name: c.name[l], description: c.desc[l] }, update: {} });
  }
  return ids;
}

/* ------------------------------------------------------------------ demo products */
type Demo = {
  slug: string; type: ProductType; category: string; collections?: string[]; price: number; name: T3; short: T3;
  material?: string; color?: string; style?: string; orientation?: string;
  dims?: { w?: number; d?: number; h?: number; dia?: number; kg?: number }; pkg?: { l: number; w: number; h: number; kg: number; count?: number };
  fragile?: boolean; oversized?: boolean; quoteOnly?: boolean; quoteOptions?: { name: string; choices: string[] }[]; featured?: boolean; exclusive?: boolean;
  images: string[]; variants?: { sku: string; title: string; options: Record<string, string>; price?: number; stock: number; backorder?: boolean }[]; stock?: number; backorder?: boolean;
  hs?: string;
};
const PRODUCT_DESC = t3(
  "This is demonstration content used to preview the store. Replace it with the real description of the piece: its origin, how it is made, its materials and its dimensions.",
  "Ceci est un contenu de démonstration destiné à prévisualiser la boutique. Remplacez-le par la description réelle de la pièce : son origine, sa fabrication, ses matériaux et ses dimensions.",
  "هذا محتوى تجريبي لمعاينة المتجر. استبدله بالوصف الحقيقي للقطعة: أصلها وطريقة صنعها وموادها وأبعادها.",
);
const m = (major: number) => Math.round(major * (["JPY", "KRW"].includes(BASE) ? 1 : 100));

const DEMOS: Demo[] = [
  { slug: "demo-zellige-round-table-forest", type: "TABLE", category: "zellige-tables", collections: ["signature-zellige"], price: m(890), featured: true,
    name: t3("Round Zellige Table — Forest (demo)", "Table ronde en zellige — Forêt (démo)", "طاولة زليج دائرية — أخضر (تجريبي)"),
    short: t3("Demo piece: hand-cut zellige top on a wrought-iron base.", "Pièce de démonstration : plateau en zellige taillé main sur piètement en fer forgé.", "قطعة تجريبية: سطح من الزليج المقطوع يدويًا على قاعدة من الحديد المطروق."),
    material: "Zellige", color: "Green", style: "Traditional", dims: { dia: 80, h: 45, kg: 28 }, pkg: { l: 90, w: 90, h: 25, kg: 34 }, fragile: true, hs: "940360",
    images: ["/demo/products/zellige-round-green.svg", "/demo/lifestyle-1.svg", "/demo/craft-zellige.svg"],
    variants: [
      { sku: "DEMO-ZRT-F-80", title: "Ø 80 cm", options: { Diameter: "80 cm" }, stock: 3 },
      { sku: "DEMO-ZRT-F-100", title: "Ø 100 cm", options: { Diameter: "100 cm" }, price: m(1090), stock: 0, backorder: true },
    ] },
  { slug: "demo-zellige-round-table-cobalt", type: "TABLE", category: "round-tables", collections: ["signature-zellige"], price: m(940), exclusive: true,
    name: t3("Round Zellige Table — Cobalt (demo)", "Table ronde en zellige — Cobalt (démo)", "طاولة زليج دائرية — أزرق (تجريبي)"),
    short: t3("Demo piece: cobalt and ivory star pattern.", "Pièce de démonstration : motif étoilé cobalt et ivoire.", "قطعة تجريبية: نقش نجمي أزرق وعاجي."),
    material: "Zellige", color: "Blue", style: "Traditional", dims: { dia: 90, h: 45, kg: 32 }, pkg: { l: 100, w: 100, h: 25, kg: 39 }, fragile: true, hs: "940360",
    images: ["/demo/products/zellige-round-blue.svg", "/demo/social-1.svg"], stock: 2 },
  { slug: "demo-mosaic-coffee-table-terracotta", type: "TABLE", category: "coffee-tables", price: m(720), featured: true,
    name: t3("Mosaic Coffee Table — Terracotta (demo)", "Table basse en mosaïque — Terracotta (démo)", "طاولة قهوة من الفسيفساء — طيني (تجريبي)"),
    short: t3("Demo piece: rectangular mosaic top in warm earth tones.", "Pièce de démonstration : plateau rectangulaire en mosaïque aux tons terre.", "قطعة تجريبية: سطح فسيفساء مستطيل بألوان ترابية دافئة."),
    material: "Mosaic", color: "Terracotta", style: "Contemporary", dims: { w: 110, d: 60, h: 40, kg: 30 }, pkg: { l: 120, w: 70, h: 30, kg: 37 }, fragile: true, hs: "940360",
    images: ["/demo/products/mosaic-coffee-terracotta.svg", "/demo/social-4.svg"], stock: 4 },
  { slug: "demo-cedar-zellige-dining-table", type: "TABLE", category: "dining-tables", price: m(2950), oversized: true,
    name: t3("Cedar & Zellige Dining Table (demo)", "Table à manger en cèdre et zellige (démo)", "طاولة طعام من الأرز والزليج (تجريبي)"),
    short: t3("Demo piece: large dining table — shipped by freight, quotation required.", "Pièce de démonstration : grande table — expédition en fret, sur devis.", "قطعة تجريبية: طاولة طعام كبيرة — شحن بالبضائع، يتطلب عرض سعر."),
    material: "Cedar wood", color: "Natural", style: "Traditional", dims: { w: 200, d: 100, h: 76, kg: 85 }, pkg: { l: 215, w: 110, h: 30, kg: 70, count: 2 }, fragile: true, hs: "940360",
    images: ["/demo/products/dining-cedar-zellige.svg", "/demo/lifestyle-3.svg"], stock: 1 },
  { slug: "demo-hammered-brass-tray-table", type: "TABLE", category: "brass-tables", price: m(540),
    name: t3("Hammered Brass Tray Table (demo)", "Table plateau en laiton martelé (démo)", "طاولة صينية من النحاس المطروق (تجريبي)"),
    short: t3("Demo piece: engraved brass tray on a folding wooden stand.", "Pièce de démonstration : plateau en laiton gravé sur support pliant en bois.", "قطعة تجريبية: صينية نحاسية منقوشة على حامل خشبي قابل للطي."),
    material: "Brass", color: "Gold", style: "Traditional", dims: { dia: 70, h: 50, kg: 9 }, pkg: { l: 80, w: 80, h: 20, kg: 12 }, hs: "741820",
    images: ["/demo/products/brass-tray.svg", "/demo/social-5.svg"], stock: 5 },
  { slug: "demo-custom-zellige-table", type: "TABLE", category: "custom-tables", price: m(1500), quoteOnly: true,
    name: t3("Bespoke Zellige Table (demo)", "Table en zellige sur mesure (démo)", "طاولة زليج حسب الطلب (تجريبي)"),
    short: t3("Demo piece: made to your dimensions and colours — request a quotation.", "Pièce de démonstration : réalisée selon vos dimensions et couleurs — sur devis.", "قطعة تجريبية: تُصنع حسب مقاساتك وألوانك — اطلب عرض سعر."),
    material: "Zellige", style: "Bespoke", hs: "940360", fragile: true,
    quoteOptions: [{ name: "Shape", choices: ["Round", "Rectangular", "Square"] }, { name: "Size", choices: ["Ø 60 cm", "Ø 80 cm", "Ø 100 cm", "120 × 70 cm", "Other"] }, { name: "Base", choices: ["Wrought iron", "Cedar wood", "Brass"] }],
    images: ["/demo/craft-zellige.svg", "/demo/products/zellige-round-green.svg"] },
  { slug: "demo-medina-arches-canvas", type: "ART", category: "contemporary-moroccan-art", collections: ["atelier-canvas"], price: m(1200), featured: true, orientation: "portrait",
    name: t3("Medina Arches — Canvas (demo)", "Arches de la médina — Toile (démo)", "أقواس المدينة — لوحة (تجريبي)"),
    short: t3("Demo artwork: acrylic on canvas, framed.", "Œuvre de démonstration : acrylique sur toile, encadrée.", "عمل فني تجريبي: أكريليك على قماش، مؤطر."),
    material: "Acrylic on canvas", color: "Terracotta", style: "Contemporary", dims: { w: 60, h: 90, kg: 4 }, pkg: { l: 75, w: 10, h: 105, kg: 7 }, fragile: true, hs: "970110",
    images: ["/demo/products/art-medina.svg", "/demo/lifestyle-2.svg"],
    variants: [
      { sku: "DEMO-ART-MED-60-NAT", title: "60 × 90 cm · Natural oak frame", options: { Size: "60 × 90 cm", Frame: "Natural oak" }, stock: 1 },
      { sku: "DEMO-ART-MED-60-BLK", title: "60 × 90 cm · Black frame", options: { Size: "60 × 90 cm", Frame: "Black" }, stock: 1 },
    ] },
  { slug: "demo-desert-dunes-painting", type: "ART", category: "traditional-moroccan-paintings", collections: ["atelier-canvas"], price: m(980), orientation: "portrait",
    name: t3("Desert Dunes — Painting (demo)", "Dunes du désert — Peinture (démo)", "كثبان الصحراء — لوحة (تجريبي)"),
    short: t3("Demo artwork: oil on canvas.", "Œuvre de démonstration : huile sur toile.", "عمل فني تجريبي: زيت على قماش."),
    material: "Oil on canvas", color: "Sand", style: "Traditional", dims: { w: 50, h: 70, kg: 3 }, pkg: { l: 65, w: 10, h: 85, kg: 5 }, fragile: true, hs: "970110",
    images: ["/demo/products/art-desert.svg", "/demo/social-6.svg"], stock: 1 },
  { slug: "demo-abstract-composition-cobalt", type: "ART", category: "abstract-artwork", price: m(760), exclusive: true, orientation: "portrait",
    name: t3("Abstract Composition — Cobalt (demo)", "Composition abstraite — Cobalt (démo)", "تكوين تجريدي — أزرق (تجريبي)"),
    short: t3("Demo artwork: mixed media on canvas.", "Œuvre de démonstration : technique mixte sur toile.", "عمل فني تجريبي: وسائط مختلطة على قماش."),
    material: "Mixed media", color: "Blue", style: "Abstract", dims: { w: 70, h: 100, kg: 4 }, pkg: { l: 85, w: 10, h: 115, kg: 7 }, fragile: true, hs: "970110",
    images: ["/demo/products/art-abstract.svg", "/demo/products/art-abstract-2.svg"], stock: 1 },
];

async function seedProducts(cats: Record<string, string>, cols: Record<string, string>) {
  for (const [i, p] of DEMOS.entries()) {
    const exists = await db.product.findUnique({ where: { slug: p.slug } });
    if (exists) continue;
    await db.product.create({
      data: {
        slug: p.slug, type: p.type, status: "PUBLISHED", publishedAt: new Date(), isDemo: true, categoryId: cats[p.category], basePrice: p.price,
        isQuoteOnly: !!p.quoteOnly, quoteOptions: p.quoteOptions ?? [], isFeatured: !!p.featured, isExclusive: !!p.exclusive,
        material: p.material, color: p.color, style: p.style, orientation: p.orientation,
        widthCm: p.dims?.w, depthCm: p.dims?.d, heightCm: p.dims?.h, diameterCm: p.dims?.dia, weightKg: p.dims?.kg,
        packageLengthCm: p.pkg?.l, packageWidthCm: p.pkg?.w, packageHeightCm: p.pkg?.h, packageWeightKg: p.pkg?.kg, packagesCount: p.pkg?.count ?? 1,
        isFragile: !!p.fragile, isOversized: !!p.oversized, hsCode: p.hs, countryOfOrigin: "MA", customsDescription: p.type === "ART" ? "Original painting on canvas" : "Handmade table",
        sortOrder: i,
        translations: { create: (["en", "fr", "ar"] as const).map((l) => ({ locale: l, name: p.name[l], shortDescription: p.short[l], description: PRODUCT_DESC[l] })) },
        images: { create: p.images.map((url, k) => ({ url, alt: `${p.name.en} — demo illustration ${k + 1}`, sortOrder: k, kind: k === 0 ? "PRODUCT" : "LIFESTYLE" })) },
        variants: { create: p.variants?.length
          ? p.variants.map((v, k) => ({ sku: v.sku, title: v.title, options: v.options, price: v.price, stock: v.stock, allowBackorder: !!v.backorder, isDefault: k === 0, sortOrder: k }))
          : [{ sku: `DEMO-${p.slug.slice(5, 40).toUpperCase()}`, stock: p.stock ?? 0, allowBackorder: !!p.backorder || !!p.quoteOnly, isDefault: true }] },
        collections: { create: (p.collections ?? []).map((c) => ({ collectionId: cols[c] })) },
      },
    });
  }
}

/* ------------------------------------------------------------------ currencies */
async function seedCurrencies() {
  const list: [string, string, number][] = [
    ["EUR", "Euro", 2], ["MAD", "Moroccan dirham", 2], ["USD", "US dollar", 2], ["GBP", "Pound sterling", 2], ["CAD", "Canadian dollar", 2],
    ["CHF", "Swiss franc", 2], ["AED", "UAE dirham", 2], ["SAR", "Saudi riyal", 2], ["AUD", "Australian dollar", 2], ["JPY", "Japanese yen", 0],
  ];
  for (const [i, [code, name, decimals]] of list.entries())
    await db.currency.upsert({
      where: { code },
      create: { code, name, decimals, sortOrder: i, enabled: true, ...(code === BASE ? { rate: 1, rateSource: "base currency", rateUpdatedAt: new Date() } : {}) },
      update: code === BASE ? { rate: 1, rateSource: "base currency" } : {},
    });
}

/* ------------------------------------------------------------------ shipping */
async function seedShipping() {
  if (await db.shippingZone.count()) return;
  const demo = process.env.SEED_DEMO_SHIPPING === "true";
  const zones: { name: string; countries: string[]; demoPrice?: number; days?: [number, number] }[] = [
    { name: "Morocco", countries: ["MA"], demoPrice: m(30), days: [2, 5] },
    { name: "European Union", countries: ["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE"], demoPrice: m(120), days: [5, 10] },
    { name: "United Kingdom", countries: ["GB"], demoPrice: m(140), days: [5, 10] },
    { name: "United States & Canada", countries: ["US", "CA"], demoPrice: m(190), days: [7, 14] },
    { name: "Middle East", countries: ["AE", "SA", "QA", "KW", "BH", "OM", "JO"], demoPrice: m(170), days: [6, 12] },
    { name: "Asia & Oceania", countries: ["JP", "CN", "HK", "SG", "KR", "IN", "AU", "NZ"], demoPrice: m(220), days: [8, 16] },
    { name: "Rest of world", countries: ["*"] },
  ];
  for (const [i, z] of zones.entries()) {
    await db.shippingZone.create({
      data: {
        name: z.name, countries: z.countries, incoterm: "DAP", sortOrder: i,
        rates: { create: [
          // Always available: the customer can request a quotation instead of seeing an invented price.
          { name: "Special delivery quotation", method: "QUOTE_ONLY", allowsOversized: true, allowsFragile: true, sortOrder: 9 },
          { name: "DHL Express (live rate)", carrier: "dhl", method: "CARRIER_API", allowsFragile: true, isActive: true, sortOrder: 1 },
          ...(demo && z.demoPrice ? [{ name: "Insured courier (DEMO RATE)", carrier: "dhl", method: "WEIGHT_BASED" as const, price: z.demoPrice, pricePerKg: m(6), minWeightKg: 0, minDays: z.days![0], maxDays: z.days![1], insuranceIncluded: true, isDemo: true, sortOrder: 0 }] : []),
        ] },
      },
    });
  }
}

/* ------------------------------------------------------------------ content */
const REVIEW_NOTE = "> **Template.** This document must be completed with your company details and reviewed by a qualified lawyer for Morocco and each market you sell to before publication.\n\n";

const LEGAL: Record<string, { title: string; body: string }> = {
  terms: { title: "Terms & Conditions", body: `${REVIEW_NOTE}## Who we are
These terms govern purchases from this website, operated by [Company legal name], registered in Morocco under [RC / ICE number], with its registered office at [address]. Contact: [email].

## Orders
An order is accepted when we confirm payment. We may decline or cancel an order in case of a pricing error, unavailability or suspected fraud; any amount received is then refunded in full.

## Prices and currencies
Prices are set in our base currency. Amounts shown in other currencies are for information. The currency and amount you will be charged are stated at checkout before payment.

## Handmade pieces
Our pieces are made by hand. Slight variations in colour, size and pattern are inherent to the craft and are not defects.

## Delivery, duties and taxes
Delivery options, times and the treatment of import duties and taxes (DAP or DDP) are shown at checkout and described in the Shipping and International Customs policies.

## Withdrawal, returns and refunds
See the Returns & Refunds policy. Bespoke pieces made to your specifications may be excluded where the law allows.

## Liability
[To be completed after legal review.]

## Governing law and disputes
[To be completed after legal review. Consumer protection rules of your country of residence may also apply.]` },
  privacy: { title: "Privacy Policy", body: `${REVIEW_NOTE}## Controller
[Company legal name], [address], [email]. [Data protection contact, and CNDP declaration reference for Morocco.]

## Data we collect
- Order data: name, email, phone, delivery and billing addresses, order contents.
- Account data, if you create an account.
- Payment data is processed by our payment provider; we do not store card numbers.
- With your consent only: analytics events about how the store is used, and newsletter subscription.

## Why we use it
To process and deliver orders, provide customer service, meet legal obligations (accounting, customs), prevent fraud and — with consent — send newsletters or one cart reminder.

## Sharing
Payment providers, carriers and customs brokers (for delivery), email service providers, hosting providers. [List providers and transfer safeguards.]

## Retention
[To be defined: e.g. order records for the legally required accounting period.]

## Your rights
Access, rectification, deletion, objection, restriction and portability, as applicable. Contact [email]. You may also contact your data protection authority.` },
  cookies: { title: "Cookie Policy", body: `${REVIEW_NOTE}## Essential cookies
Used to run the store: shopping bag, sign-in session, language and currency preferences, and your cookie choice. They cannot be disabled.

## Analytics (optional)
Only if you accept: first-party measurement of product views, searches and checkout steps to improve the store. No advertising cookies are used. You can change your choice at any time by clearing the consent cookie.

## Third parties
Payment pages are operated by the payment provider and governed by its own policy.` },
  shipping: { title: "Shipping Policy", body: `${REVIEW_NOTE}## Where we ship
We ship from Morocco to the destinations offered at checkout.

## Prices and times
Shipping prices and estimated delivery times are shown at checkout for your address. Large, heavy or fragile pieces may require a delivery quotation, which we confirm before you pay.

## Packaging and insurance
[Describe your packaging, crating for paintings and tables, and insurance cover.]

## Tracking
You receive a tracking number by email when your order is dispatched.

## Damage in transit
[Describe how to report damage, deadlines and evidence required.]` },
  returns: { title: "Returns & Refunds", body: `${REVIEW_NOTE}## Return window
[Number] days from delivery, where applicable law provides a right of withdrawal.

## Conditions
Items must be returned unused, in their original packaging. Bespoke pieces made to your specifications are [excluded / conditions].

## How to request a return
From your account (order page) or by contacting us with your order number.

## Return shipping
[Who pays return shipping, and how fragile/oversized items are collected.]

## Refunds
Refunds are made to the original payment method once the item is received and inspected. Import duties and taxes paid to customs are [refundable / not refundable — to be confirmed].` },
  customs: { title: "International Customs Policy", body: `${REVIEW_NOTE}## Duties and taxes
International orders may be subject to import duties, taxes (such as VAT or GST) and carrier clearance fees set by the destination country.

## DAP and DDP
- **DAP (Delivered At Place):** charges are not included; the carrier or customs may collect them from the recipient on delivery.
- **DDP (Delivered Duty Paid):** charges calculated at checkout are collected with your payment.
Checkout tells you which applies to your destination before you pay. When charges cannot be calculated reliably, checkout says so.

## Documentation
Each shipment carries a commercial invoice with product descriptions, HS tariff codes, country of origin (Morocco) and declared value.

## Refused shipments
[Describe what happens if the recipient refuses to pay import charges.]` },
  "legal-notice": { title: "Legal Notice", body: `${REVIEW_NOTE}## Publisher
[Company legal name], [legal form], registered in Morocco under [RC / ICE]. Registered office: [address]. Email: [email]. Phone: [phone].

## Publication director
[Name]

## Hosting
[Hosting provider name and address]` },
};

const ABOUT: Record<"en" | "fr" | "ar", { title: string; body: string }> = {
  en: { title: "From Morocco, With Art.", body: `Bringing the soul of Morocco into homes around the world — through handmade tables and artwork chosen for their craft and character.

## Our Moroccan heritage
Morocco's decorative arts — zellige, carved cedar, hammered brass and painting — carry centuries of knowledge passed from hand to hand. Our collections draw on that heritage.

## Our philosophy
We believe a piece should be made well, chosen with care and kept for a lifetime. Fewer, finer things.

## The art of craftsmanship
Each table and artwork is made by hand. Small variations of colour and form are the signature of the maker, not imperfections.

## Our collections
Moroccan tables — zellige, mosaic, brass and wood — and Moroccan art, from traditional painting to contemporary and abstract work.

## Our attention to detail
From the selection of each piece to its packaging for an international journey, we pay attention to the details that matter.

## Our worldwide vision
We deliver from Morocco to clients around the world, with clear information on delivery, duties and taxes before you buy.` },
  fr: { title: "Du Maroc, avec art.", body: `Faire entrer l'âme du Maroc dans les intérieurs du monde entier — à travers des tables et des œuvres faites main, choisies pour leur savoir-faire et leur caractère.

## Notre héritage marocain
Les arts décoratifs marocains — zellige, cèdre sculpté, laiton martelé et peinture — portent des siècles de savoir transmis de main en main. Nos collections s'en inspirent.

## Notre philosophie
Une pièce doit être bien faite, choisie avec soin et gardée toute une vie. Moins, mais mieux.

## L'art du savoir-faire
Chaque table et chaque œuvre est réalisée à la main. Les légères variations de couleur et de forme sont la signature de l'artisan, non des défauts.

## Nos collections
Tables marocaines — zellige, mosaïque, laiton et bois — et art marocain, de la peinture traditionnelle aux œuvres contemporaines et abstraites.

## Notre souci du détail
De la sélection de chaque pièce à son emballage pour un voyage international, nous soignons les détails qui comptent.

## Notre vision internationale
Nous livrons depuis le Maroc partout dans le monde, avec une information claire sur la livraison, les droits et les taxes avant l'achat.` },
  ar: { title: "من المغرب، بفن.", body: `نُدخل روح المغرب إلى البيوت حول العالم — من خلال طاولات وأعمال فنية مصنوعة يدويًا، مختارة لحرفيتها وطابعها.

## تراثنا المغربي
تحمل الفنون الزخرفية المغربية — الزليج وخشب الأرز المنحوت والنحاس المطروق والرسم — قرونًا من المعرفة المتوارثة. تستلهم مجموعاتنا هذا التراث.

## فلسفتنا
نؤمن بأن القطعة يجب أن تُصنع بإتقان وتُختار بعناية وتدوم مدى الحياة. أقل، ولكن أجود.

## فن الحرفية
كل طاولة وكل عمل فني مصنوع يدويًا. الاختلافات الطفيفة في اللون والشكل هي توقيع الصانع وليست عيوبًا.

## مجموعاتنا
طاولات مغربية — زليج وفسيفساء ونحاس وخشب — وفن مغربي، من الرسم التقليدي إلى الأعمال المعاصرة والتجريدية.

## اهتمامنا بالتفاصيل
من اختيار كل قطعة إلى تغليفها لرحلة دولية، نهتم بالتفاصيل المهمة.

## رؤيتنا العالمية
نشحن من المغرب إلى العملاء حول العالم، مع معلومات واضحة عن التوصيل والرسوم والضرائب قبل الشراء.` },
};

const JOURNAL = { slug: "journal/what-is-zellige", title: "What is zellige?", body: `Zellige is a Moroccan tilework made of small, hand-cut glazed terracotta pieces assembled into geometric patterns.

## Hand-cut, piece by piece
Each colour is glazed on a square tile, then cut by hand into the shapes that make up the pattern. The pieces are laid face down and set in mortar.

## Why no two tables are identical
Hand glazing and hand cutting create small variations in tone and edge. They give zellige its depth and light.

## Caring for a zellige table
Wipe with a soft damp cloth and mild soap. Avoid acidic cleaners. Use coasters for hot dishes.` };

async function seedContent() {
  for (const [slug, p] of Object.entries(LEGAL))
    await db.contentPage.upsert({ where: { slug_locale: { slug, locale: "en" } }, create: { slug, locale: "en", title: p.title, body: p.body, needsReview: true }, update: {} });
  for (const l of ["en", "fr", "ar"] as const)
    await db.contentPage.upsert({ where: { slug_locale: { slug: "about", locale: l } }, create: { slug: "about", locale: l, title: ABOUT[l].title, body: ABOUT[l].body }, update: {} });
  await db.contentPage.upsert({ where: { slug_locale: { slug: JOURNAL.slug, locale: "en" } }, create: { slug: JOURNAL.slug, locale: "en", title: JOURNAL.title, body: JOURNAL.body }, update: {} });
}

async function main() {
  const cats = await seedCategories();
  const cols = await seedCollections();
  await seedProducts(cats, cols);
  await seedCurrencies();
  await seedShipping();
  await seedContent();
  await seedFurnitureCategories(db);
  await retireLegacyCategories(db);
  console.log(`Seed complete (base currency ${BASE}). Next: npm run admin:create (rates refresh via /api/cron/rates).`);
  if (process.env.SEED_DEMO_SHIPPING !== "true") console.log("No priced shipping rates were created. Configure rates in Admin → Shipping, or reseed with SEED_DEMO_SHIPPING=true for flagged demo rates.");
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => db.$disconnect());
