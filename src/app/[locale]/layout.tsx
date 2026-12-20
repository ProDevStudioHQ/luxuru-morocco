import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import localFont from "next/font/local";
import "../globals.css";
import { dir, isLocale, locales, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { getCategoryTree } from "@/lib/services/catalog";
import { listCurrencies } from "@/lib/services/currency";
import { cartSnapshot, getDisplayCurrency, moneyContext } from "@/lib/services/snapshot";
import { wishlistProductIds } from "@/lib/services/wishlist";
import { getCurrentUser } from "@/lib/auth/session";
import { getSetting, tr, whatsappNumber } from "@/lib/services/settings";
import { decimalsFor } from "@/lib/money";
import { env } from "@/lib/env";
import { ShopProvider, Toasts } from "@/components/layout/ShopProvider";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { ChatDock } from "@/components/layout/ChatDock";
import { ScrollExtras } from "@/components/layout/ScrollExtras";
import { themeScript } from "@/components/layout/ThemeToggle";
import { Effects } from "@/components/ui/Effects";
import { CookieConsent } from "@/components/layout/CookieConsent";
import { VisitTracker } from "@/components/layout/VisitTracker";
import { JsonLd, organizationLd } from "@/lib/seo";
import { countryOptions } from "@/lib/countries";
import { translateSafeScript } from "@/lib/translate-safe";
import { themeCss } from "@/lib/theme";
import { cardRatio } from "@/lib/services/photo-shape";

// Fonts are files in src/fonts: a deployment must not fail because Google Fonts does not answer.
const display = localFont({ src: [{ path: "../../fonts/bodoni-moda.woff2", style: "normal" }, { path: "../../fonts/bodoni-moda-italic.woff2", style: "italic" }], weight: "400 600", variable: "--font-display", display: "swap", adjustFontFallback: "Times New Roman" });
const mono = localFont({ src: [{ path: "../../fonts/ibm-plex-mono-400.woff2", weight: "400" }, { path: "../../fonts/ibm-plex-mono-500.woff2", weight: "500" }], variable: "--font-mono-face", display: "swap" });
const body = localFont({ src: "../../fonts/schibsted-grotesk.woff2", weight: "400 700", variable: "--font-body", display: "swap" });
// Arabic letters, then the matching Latin letters and digits. No generated fallback in between: it would take the Latin ones.
const arDisplay = localFont({ src: "../../fonts/noto-kufi-arabic.woff2", weight: "500 700", variable: "--font-ar-display", display: "swap", preload: false, adjustFontFallback: false, declarations: [{ prop: "unicode-range", value: "U+0600-06FF, U+0750-077F, U+0870-08FF, U+200C-200E, U+2010-2011, U+204F, U+2E41, U+FB50-FDFF, U+FE70-FEFC" }] });
const arDisplayLatin = localFont({ src: "../../fonts/noto-kufi-arabic-latin.woff2", weight: "500 700", variable: "--font-ar-display-latin", display: "swap", preload: false });
const arBody = localFont({ src: "../../fonts/noto-sans-arabic.woff2", weight: "300 600", variable: "--font-ar-body", display: "swap", preload: false, adjustFontFallback: false, declarations: [{ prop: "unicode-range", value: "U+0600-06FF, U+0750-077F, U+0870-08FF, U+200C-200E, U+2010-2011, U+204F, U+2E41, U+FB50-FDFF, U+FE70-FEFC" }] });
const arBodyLatin = localFont({ src: "../../fonts/noto-sans-arabic-latin.woff2", weight: "300 600", variable: "--font-ar-body-latin", display: "swap", preload: false });

export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#eee7dc" }, { media: "(prefers-color-scheme: dark)", color: "#15110d" }],
  width: "device-width", initialScale: 1,
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const [brand, d] = await Promise.all([getSetting("brand"), getDictionary(locale)]);
  return {
    metadataBase: new URL(env.siteUrl),
    title: { default: `${brand.name} — ${d.meta.tagline}`, template: `%s — ${brand.name}` },
    description: tr(brand.description, locale) || d.meta.defaultDescription,
    applicationName: brand.name,
    openGraph: { type: "website", siteName: brand.name, locale: { en: "en_GB", fr: "fr_FR", ar: "ar_MA" }[locale] },
    twitter: { card: "summary_large_image" },
    alternates: { languages: Object.fromEntries(locales.map((l) => [l, `/${l}`])) },
  };
}

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale = raw as Locale;
  const [dict, categories, currencies, display_, cart, wish, user, brand, wa, social, contact, theme, navigation, chat, cards] = await Promise.all([
    getDictionary(locale), getCategoryTree(locale), listCurrencies(), getDisplayCurrency(), cartSnapshot(locale).catch(() => ({ count: 0, lines: [], subtotal: 0, discount: 0, coupon: null, freeShipping: false })),
    wishlistProductIds(), getCurrentUser(), getSetting("brand"), whatsappNumber(), getSetting("social"), getSetting("contact"),
    getSetting("theme"), getSetting("navigation"), getSetting("chat"), cardRatio(),
  ]);
  // Colours and menu are managed in the dashboard (Settings "theme" / "navigation").
  const css = themeCss(theme);
  const hidden = new Set(navigation.hiddenCategorySlugs);
  const navLinks = navigation.links
    .filter((l) => l.href && (l.href.startsWith("/") || /^https:\/\//.test(l.href)))
    .map((l) => ({ label: tr(l.label, locale), href: l.href.startsWith("/") ? `/${locale}${l.href === "/" ? "" : l.href}` : l.href }))
    .filter((l) => l.label);
  const waIcon = chat.showWhatsapp ? wa : null;
  const money = moneyContext(display_, decimalsFor(env.baseCurrency));
  const cur = currencies.map((c) => ({ code: c.code, name: c.name }));
  const navCats = categories.filter((c) => !hidden.has(c.slug)).map((c) => ({ slug: c.slug, name: c.name, imageUrl: c.imageUrl, children: c.children.map((x) => ({ slug: x.slug, name: x.name, imageUrl: x.imageUrl })) }));

  return (
    <html lang={locale} dir={dir(locale)} style={{ "--card-ratio": cards } as React.CSSProperties} className={`${display.variable} ${body.variable} ${mono.variable} ${arDisplay.variable} ${arDisplayLatin.variable} ${arBody.variable} ${arBodyLatin.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: translateSafeScript }} />
        {/* Theme before first paint (no flash). Static string, no user input. */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {/* Dashboard colours: built only from validated #rrggbb values (src/lib/theme.ts). */}
        {css && <style dangerouslySetInnerHTML={{ __html: css }} />}
      </head>
      <body className="flex min-h-dvh flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[100] focus:bg-charcoal focus:px-4 focus:py-3 focus:text-white">{dict.nav.skipToContent}</a>
        <JsonLd data={organizationLd(brand, social, contact)} />
        <ShopProvider locale={locale} dict={dict} money={money} initialCart={cart} initialWishlist={wish} countries={countryOptions(locale)}>
          <AnnouncementBar locale={locale} dict={dict} currencies={cur} />
          <Header brandName={brand.name} logoUrl={brand.logoUrl} categories={navCats} currencies={cur} signedIn={!!user} extraLinks={navLinks} showContact={navigation.showContact} showShop={navigation.showShop} />
          <main id="main" className="flex-1">{children}</main>
          <Footer locale={locale} dict={dict} categories={categories} currencies={cur} />
          <CartDrawer />
          <Toasts />
          <ScrollExtras stacked={Number(chat.enabled) + Number(!!waIcon)} />
          <Effects />
          <ChatDock chat={chat.enabled} whatsapp={waIcon} welcome={tr(chat.welcome, locale)} brand={brand.name} />
          <CookieConsent />
          <VisitTracker locale={locale} />
        </ShopProvider>
      </body>
    </html>
  );
}
