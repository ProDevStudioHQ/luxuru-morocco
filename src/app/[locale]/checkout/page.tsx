import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { getCurrentUser } from "@/lib/auth/session";
import { buildCheckout } from "@/lib/services/checkout";
import { getDisplayCurrency } from "@/lib/services/currency";
import { geoCountry } from "@/lib/security/request";
import { db } from "@/lib/db";
import { CheckoutView } from "@/components/checkout/CheckoutView";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return { title: (await getDictionary(locale)).checkout.title, robots: { index: false, follow: false } };
}

export default async function CheckoutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale = raw as Locale;
  const [user, display, geo] = await Promise.all([getCurrentUser(), getDisplayCurrency(), geoCountry()]);
  const { quote } = await buildCheckout(locale, { displayCurrency: display.code });
  const addresses = user ? await db.address.findMany({ where: { userId: user.id }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] }) : [];
  return (
    <CheckoutView
      initialQuote={quote}
      defaultCountry={geo}
      user={user ? { email: user.email, firstName: user.firstName, lastName: user.lastName } : null}
      savedAddresses={addresses.map((a) => ({ id: a.id, isDefault: a.isDefault, firstName: a.firstName, lastName: a.lastName, company: a.company ?? "", line1: a.line1, line2: a.line2 ?? "", city: a.city, region: a.region ?? "", postalCode: a.postalCode ?? "", country: a.country, phone: a.phone ?? "" }))}
    />
  );
}
