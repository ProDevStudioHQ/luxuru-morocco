import { cache } from "react";
import { plainName } from "@/lib/brand";
import { db } from "@/lib/db";
import type { Locale } from "@/lib/i18n/config";
import { env } from "@/lib/env";
import type { HomeBlock } from "@/lib/home-blocks";

export type { HomeBlock };

/** A string translated per locale. English is the fallback. */
export type L = { en: string; fr?: string; ar?: string };
export const tr = (v: L | undefined | null, locale: Locale): string => (v ? v[locale] || v.en || "" : "");
const L3 = (en: string, fr: string, ar: string): L => ({ en, fr, ar });

export type BrandSettings = {
  name: string;
  logoUrl: string | null;
  tagline: L;
  description: L;
  legalName: string;
  registration: string;
  taxId: string;
  address: string;
};
export type ContactSettings = { email: string; phone: string; whatsapp: string; hours: L; address: string };
export type SocialSettings = { instagram: string; facebook: string; pinterest: string; tiktok: string; youtube: string };
export type AnnouncementSettings = {
  enabled: boolean; text: L; href: string;
  /** Bar colours as #rrggbb; empty = the design's default rust gradient / white text. */
  background: string; textColor: string;
  /** Desktop extras on the bar: help links (track order, contact, trade) and the language/currency pickers. */
  showLinks: boolean; showSwitchers: boolean;
  /** Contact details (Settings "contact") and social icons (Settings "social") on the bar. */
  showEmail: boolean; showPhone: boolean; showSocial: boolean;
};
/** Footer blocks that can be switched off, and an optional note above the legal bar. */
/** Floating contact buttons. WhatsApp also needs a number (Settings "contact"). */
export type ChatSettings = { enabled: boolean; showWhatsapp: boolean; welcome: L };
export type FooterSettings = { showNewsletter: boolean; showTrade: boolean; showContact: boolean; showHelp: boolean; showSocial: boolean; showPayments: boolean; note: L };
/** Homepage blocks in default order; they can be hidden and reordered (the hero always comes first). `promo` shows when promo.enabled. */
export const HOME_SECTIONS = ["craft", "why", "how", "rooms", "featured", "rails", "promo", "trade", "reviews", "faq", "social", "cta"] as const;
export type HomeSection = (typeof HOME_SECTIONS)[number];
/** Brand colours as #rrggbb; empty = design default. Applied as CSS variables on every page. */
export type ThemeSettings = { primary: string; accent: string; night: string; background: string; surface: string; ink: string };
/** Header menu: which top-level categories appear, extra links, and the Contact item. */
export type NavigationSettings = { hiddenCategorySlugs: string[]; links: { label: L; href: string }[]; showContact: boolean; showShop: boolean };
export type HomeCollectionCard = { categorySlug: string; title: L; description: L; imageUrl: string };
export type HomepageSettings = {
  /** Parts added in the dashboard (announcement, banner, listings, offer…). Read through activeBlocks(). */
  blocks: HomeBlock[];
  /** Keys of built-in and added parts that are switched off. */
  hiddenSections: string[];
  /** Block order chosen in the dashboard; blocks missing from it follow in the default order. May hold "hero" and added parts. */
  sectionOrder: string[];
  /** Up to 6 categories for the home page, in order, each with up to 4 chosen products ("" = filled automatically). Empty = the first 6. */
  categories: { slug: string; productSlugs: string[] }[];
  /** Questions & answers (markdown-lite answers). Empty = the built-in texts. */
  faq: { q: L; a: L }[];
  hero: {
    /** "full": only the photos, edge to edge, with the first button under them. "split": photos beside the headline. */
    layout: "full" | "split";
    /** Width of the "full" banner: medium (fits the screen with its button), large (page width), screen (edge to edge). */
    size: "medium" | "large" | "screen";
    /** More photos after imageUrl: the hero becomes a slideshow. */
    slides: string[];
    /** Seconds each photo stays (2–30). */
    slideSeconds: number;
    imageUrl: string; imageAlt: L; eyebrow: L; title: L; subtitle: L; secondary: L; primaryHref: string; secondaryHref: string; primaryLabel: L; secondaryLabel: L };
  collections: HomeCollectionCard[];
  featuredProductSlugs: string[];
  craft: { title: L; body: L; imageUrl: string; imageAlt: L; details: { title: L; body: L }[] };
  gallery: { imageUrl: string; alt: L; productSlug?: string }[];
  why: { title: L; body: L }[];
  social: { imageUrl: string; alt: L; href?: string }[];
  promo: { enabled: boolean; title: L; body: L; href: string; imageUrl: string };
  /** Optional photos on the two "For your home / For professionals" cards. */
  trade: { homeImageUrl: string; prosImageUrl: string };
  /** Optional background photo of the closing call-to-action block. */
  cta: { imageUrl: string };
};
export type StoreSettings = {
  /** Currencies customers may choose for DISPLAY (rates from Currency table) */
  defaultDisplayCurrency: string;
  /** Countries we never ship to */
  restrictedCountries: string[];
  lowStockThreshold: number;
  returnsWindowDays: number | null;
  analyticsEnabled: boolean;
  abandonedCartHours: number;
};

export type AboutSettings = { heroImageUrl: string; sectionImages: string[] };

export type SettingsMap = {
  about: AboutSettings;
  brand: BrandSettings;
  contact: ContactSettings;
  social: SocialSettings;
  announcement: AnnouncementSettings;
  footer: FooterSettings;
  chat: ChatSettings;
  theme: ThemeSettings;
  navigation: NavigationSettings;
  homepage: HomepageSettings;
  store: StoreSettings;
};

/**
 * Defaults. Company facts (legal name, address, phone…) are intentionally EMPTY:
 * they must be entered by the merchant in Admin → Settings, never invented.
 */
export const DEFAULT_SETTINGS: SettingsMap = {
  about: { heroImageUrl: "/demo/about-hero.svg", sectionImages: ["/demo/craft-zellige.svg", "/demo/lifestyle-2.svg", "/demo/collection-tables.svg"] },
  brand: {
    name: "LUXURY MOROCCAN",
    logoUrl: null,
    tagline: L3("Bring the Soul of Morocco Into Your Home.", "Faites entrer l'âme du Maroc chez vous.", "أدخل روح المغرب إلى منزلك."),
    description: L3(
      "Handmade Moroccan tables and fine artwork, designed in Morocco and delivered worldwide.",
      "Tables marocaines faites main et œuvres d'art, conçues au Maroc et livrées dans le monde entier.",
      "طاولات مغربية مصنوعة يدويًا وأعمال فنية راقية، صُممت في المغرب وتُشحن إلى العالم.",
    ),
    legalName: "",
    registration: "",
    taxId: "",
    address: "",
  },
  contact: { email: "", phone: "", whatsapp: "", hours: L3("", "", ""), address: "" },
  social: { instagram: "", facebook: "", pinterest: "", tiktok: "", youtube: "" },
  announcement: {
    enabled: true,
    text: L3("Authentic Moroccan Craftsmanship — Shipping Worldwide", "Artisanat marocain authentique — Livraison dans le monde entier", "حِرفية مغربية أصيلة — شحن إلى جميع أنحاء العالم"),
    href: "",
    background: "", textColor: "", showLinks: true, showSwitchers: true,
    showEmail: false, showPhone: false, showSocial: false,
  },
  chat: { enabled: true, showWhatsapp: true, welcome: L3("", "", "") },
  footer: { showNewsletter: true, showTrade: true, showContact: true, showHelp: true, showSocial: true, showPayments: true, note: L3("", "", "") },
  theme: { primary: "", accent: "", night: "", background: "", surface: "", ink: "" },
  navigation: { hiddenCategorySlugs: [], links: [], showContact: true, showShop: true },
  homepage: {
    blocks: [], hiddenSections: [], sectionOrder: [], categories: [], faq: [],
    hero: {
      layout: "full", size: "medium", slides: [], slideSeconds: 5,
      imageUrl: "/images/hero-office-mosaic-desk.jpg",
      imageAlt: L3(
        "Walnut executive desk with a wood and coloured mosaic inlay, matching round side table and leather armchairs in a bright office",
        "Bureau de direction en noyer avec marqueterie de bois et mosaïque colorée, table d’appoint ronde assortie et fauteuils en cuir dans un bureau lumineux",
        "مكتب تنفيذي من خشب الجوز بتطعيم خشبي وفسيفساء ملوّنة، مع طاولة جانبية دائرية متناسقة وكراسٍ جلدية في مكتب مضيء",
      ),
      eyebrow: L3("Designed in Morocco", "Conçu au Maroc", "صُمّم في المغرب"),
      title: L3("Moroccan Heritage. Timeless Living.", "Héritage marocain. Art de vivre intemporel.", "تراث مغربي. عيش خالد."),
      subtitle: L3(
        "Discover the beauty of authentic Moroccan craftsmanship through exclusive handmade tables and extraordinary artwork.",
        "Découvrez la beauté de l'artisanat marocain authentique à travers des tables faites main exclusives et des œuvres d'exception.",
        "اكتشف جمال الحِرفية المغربية الأصيلة من خلال طاولات حصرية مصنوعة يدويًا وأعمال فنية استثنائية.",
      ),
      secondary: L3(
        "Designed in Morocco. Crafted With Heritage. Delivered Worldwide.",
        "Conçu au Maroc. Façonné avec héritage. Livré dans le monde entier.",
        "صُمّم في المغرب. صُنع بإرث عريق. يُشحن إلى العالم.",
      ),
      primaryHref: "/shop",
      secondaryHref: "/about",
      primaryLabel: L3("Explore the Collection", "Découvrir la collection", "اكتشف المجموعة"),
      secondaryLabel: L3("Discover Our Story", "Notre histoire", "اكتشف قصتنا"),
    },
    collections: [
      {
        categorySlug: "living-room",
        title: L3("Living Room Furniture", "Mobilier de salon", "أثاث غرفة المعيشة"),
        description: L3(
          "Elegant, comfortable pieces that turn a living room into a stylish and welcoming space.",
          "Des pièces élégantes et confortables pour un salon raffiné et accueillant.",
          "قطع أنيقة ومريحة تجعل غرفة المعيشة مساحة راقية ومرحّبة.",
        ),
        imageUrl: "/demo/collection-tables.svg",
      },
      {
        categorySlug: "home-decoration",
        title: L3("Home Decoration", "Décoration intérieure", "ديكور المنزل"),
        description: L3(
          "Wall art, lighting and statement pieces that bring personality to every room.",
          "Art mural, luminaires et pièces fortes qui donnent du caractère à chaque pièce.",
          "فن جداري وإضاءة وقطع مميزة تمنح كل غرفة شخصيتها.",
        ),
        imageUrl: "/demo/collection-art.svg",
      },
    ],
    featuredProductSlugs: [],
    craft: {
      title: L3("Made in Morocco. Created to Inspire.", "Fait au Maroc. Créé pour inspirer.", "صُنع في المغرب. ليُلهم."),
      body: L3(
        "Each table begins as hand-cut zellige: glazed terracotta tiles chiselled one by one and set into geometric compositions. Each painting is worked by hand on canvas. We describe every piece exactly as it is — its materials, its dimensions, and the techniques used to make it.",
        "Chaque table naît d'un zellige taillé à la main : des carreaux de terre cuite émaillée ciselés un à un puis assemblés en compositions géométriques. Chaque tableau est peint à la main sur toile. Nous décrivons chaque pièce telle qu'elle est : ses matières, ses dimensions et ses techniques.",
        "تبدأ كل طاولة بالزليج المقطوع يدويًا: بلاطات من الطين المزجج تُنحت واحدة تلو الأخرى وتُرصّ في تراكيب هندسية. وكل لوحة تُرسم يدويًا على القماش. نصف كل قطعة كما هي تمامًا: خاماتها وأبعادها وتقنيات صنعها.",
      ),
      imageUrl: "/demo/craft-zellige.svg",
      imageAlt: L3("Close-up of hand-cut zellige tiles", "Gros plan sur des zelliges taillés à la main", "لقطة مقربة لبلاط زليج مقطوع يدويًا"),
      details: [
        { title: L3("Zellige", "Zellige", "الزليج"), body: L3("Glazed terracotta tiles, cut and set by hand.", "Terre cuite émaillée, taillée et posée à la main.", "طين مزجج يُقطع ويُرصّ يدويًا.") },
        { title: L3("Mosaic", "Mosaïque", "الفسيفساء"), body: L3("Geometric compositions rooted in Moroccan tradition.", "Compositions géométriques ancrées dans la tradition marocaine.", "تراكيب هندسية متجذرة في التقاليد المغربية.") },
        { title: L3("Paint on canvas", "Peinture sur toile", "رسم على القماش"), body: L3("Original works painted by hand.", "Œuvres originales peintes à la main.", "أعمال أصلية مرسومة يدويًا.") },
      ],
    },
    gallery: [
      { imageUrl: "/demo/lifestyle-1.svg", alt: L3("Zellige coffee table in a living room", "Table basse en zellige dans un salon", "طاولة قهوة من الزليج في صالون") },
      { imageUrl: "/demo/lifestyle-2.svg", alt: L3("Painting above a console", "Tableau au-dessus d'une console", "لوحة فوق طاولة جانبية") },
      { imageUrl: "/demo/lifestyle-3.svg", alt: L3("Dining table set for dinner", "Table à manger dressée", "طاولة طعام مُعدّة للعشاء") },
    ],
    why: [
      { title: L3("Authentic Moroccan Craftsmanship", "Artisanat marocain authentique", "حِرفية مغربية أصيلة"), body: L3("Pieces made by hand in Morocco, described honestly — materials, techniques and dimensions.", "Des pièces faites à la main au Maroc, décrites avec exactitude : matières, techniques et dimensions.", "قطع مصنوعة يدويًا في المغرب، موصوفة بصدق: الخامات والتقنيات والأبعاد.") },
      { title: L3("Carefully Selected Materials", "Matières soigneusement choisies", "خامات مختارة بعناية"), body: L3("Every listing states what the piece is made of, so you know exactly what you are buying.", "Chaque fiche indique la composition exacte de la pièce.", "يذكر كل منتج مكوناته بدقة، لتعرف ما تشتريه.") },
      { title: L3("Secure International Shopping", "Achat international sécurisé", "تسوق دولي آمن"), body: L3("Payments are processed by the payment provider on its secure page; we never see your card details.", "Les paiements sont traités sur la page sécurisée du prestataire ; nous ne voyons jamais vos données de carte.", "تتم معالجة المدفوعات على صفحة مزوّد الدفع الآمنة، ولا نطّلع على بيانات بطاقتك.") },
      { title: L3("Worldwide Delivery", "Livraison internationale", "توصيل إلى العالم"), body: L3("Shipped from Morocco with tracking. Duties and taxes are shown clearly before you pay.", "Expédié depuis le Maroc avec suivi. Droits et taxes indiqués clairement avant paiement.", "يُشحن من المغرب مع التتبع، وتُعرض الرسوم والضرائب بوضوح قبل الدفع.") },
    ],
    social: [
      { imageUrl: "/demo/social-1.svg", alt: L3("Zellige detail", "Détail de zellige", "تفصيل زليج") },
      { imageUrl: "/demo/social-2.svg", alt: L3("Painting detail", "Détail de peinture", "تفصيل لوحة") },
      { imageUrl: "/demo/social-3.svg", alt: L3("Interior with mosaic table", "Intérieur avec table en mosaïque", "ديكور بطاولة فسيفساء") },
      { imageUrl: "/demo/social-4.svg", alt: L3("Geometric pattern", "Motif géométrique", "زخرفة هندسية") },
      { imageUrl: "/demo/social-5.svg", alt: L3("Brass details", "Détails en laiton", "تفاصيل نحاسية") },
      { imageUrl: "/demo/social-6.svg", alt: L3("Canvas in natural light", "Toile en lumière naturelle", "لوحة في ضوء طبيعي") },
    ],
    promo: { enabled: false, title: L3("", "", ""), body: L3("", "", ""), href: "", imageUrl: "" },
    trade: { homeImageUrl: "", prosImageUrl: "" },
    cta: { imageUrl: "" },
  },
  store: {
    defaultDisplayCurrency: env.baseCurrency,
    restrictedCountries: [],
    lowStockThreshold: 2,
    returnsWindowDays: null,
    analyticsEnabled: true,
    abandonedCartHours: 24,
  },
};

function merge<T>(defaults: T, stored: unknown): T {
  if (stored === null || stored === undefined || typeof stored !== "object" || Array.isArray(stored)) return (stored as T) ?? defaults;
  if (typeof defaults !== "object" || defaults === null || Array.isArray(defaults)) return stored as T;
  const out: Record<string, unknown> = { ...(defaults as Record<string, unknown>) };
  for (const [k, v] of Object.entries(stored as Record<string, unknown>)) {
    const d = (defaults as Record<string, unknown>)[k];
    out[k] = d && typeof d === "object" && !Array.isArray(d) ? merge(d, v) : v;
  }
  return out as T;
}

export const getSetting = cache(async <K extends keyof SettingsMap>(key: K): Promise<SettingsMap[K]> => {
  try {
    const row = await db.setting.findUnique({ where: { key } });
    const value = merge(DEFAULT_SETTINGS[key], row?.value);
    if (key === "brand") { const b = value as BrandSettings; return { ...b, name: plainName(b.name) } as SettingsMap[K]; }
    return value;
  } catch {
    return DEFAULT_SETTINGS[key];
  }
});

export async function saveSetting<K extends keyof SettingsMap>(key: K, value: SettingsMap[K]) {
  await db.setting.upsert({ where: { key }, create: { key, value: value as object }, update: { value: value as object } });
}

/** WhatsApp number: admin setting first, then env. Digits only, for wa.me links. */
export async function whatsappNumber(): Promise<string | null> {
  const c = await getSetting("contact");
  const raw = c.whatsapp || env.whatsappNumber || "";
  const digits = raw.replace(/\D/g, "");
  return digits.length >= 8 ? digits : null;
}
