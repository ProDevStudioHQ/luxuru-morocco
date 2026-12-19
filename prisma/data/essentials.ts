/**
 * Starting content every installation needs (no demo products, nothing invented): the About page, legal page
 * TEMPLATES (flagged "needs review"), one journal article and the display currencies (without exchange rates).
 */
import type { PrismaClient } from "@prisma/client";

const BASE = (process.env.BASE_CURRENCY ?? "EUR").toUpperCase();

/* ------------------------------------------------------------------ currencies */
export async function seedCurrencies(db: PrismaClient) {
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
Only if you accept: first-party measurement of the pages you visit, the time spent on them, the site or campaign link you came from, your type of device and time zone, product views, searches and checkout steps, to improve the store. A random number kept in your browser tells a new visitor from a returning one. No advertising cookies are used. You can change your choice at any time by clearing the consent cookie.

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

export async function seedContent(db: PrismaClient) {
  for (const [slug, p] of Object.entries(LEGAL))
    await db.contentPage.upsert({ where: { slug_locale: { slug, locale: "en" } }, create: { slug, locale: "en", title: p.title, body: p.body, needsReview: true }, update: {} });
  for (const l of ["en", "fr", "ar"] as const)
    await db.contentPage.upsert({ where: { slug_locale: { slug: "about", locale: l } }, create: { slug: "about", locale: l, title: ABOUT[l].title, body: ABOUT[l].body }, update: {} });
  await db.contentPage.upsert({ where: { slug_locale: { slug: JOURNAL.slug, locale: "en" } }, create: { slug: JOURNAL.slug, locale: "en", title: JOURNAL.title, body: JOURNAL.body }, update: {} });
}
