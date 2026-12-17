import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { TrackOrderForm } from "@/components/account/TrackOrderForm";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return { title: (await getDictionary(locale)).account.trackTitle, robots: { index: false } };
}

export default async function TrackOrderPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ number?: string }> }) {
  const { locale } = await params;
  const { number } = await searchParams;
  const prefill = number && /^[A-Z0-9-]{6,40}$/i.test(number) ? number.toUpperCase() : undefined;
  if (!isLocale(locale)) notFound();
  const d = await getDictionary(locale as Locale);
  return (
    <div className="mx-auto max-w-md px-5 py-20">
      <h1 className="h2">{d.account.trackTitle}</h1>
      <p className="mt-3 mb-10 text-muted">{d.account.trackIntro}</p>
      <TrackOrderForm defaultNumber={prefill} />
    </div>
  );
}
