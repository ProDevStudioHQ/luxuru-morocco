import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { sha256 } from "@/lib/security/tokens";
import { isLocale, lp, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";

export const metadata = { robots: { index: false } };

/** Double opt-in: marketing email is only sent to CONFIRMED subscribers. */
export default async function ConfirmNewsletter({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ token?: string; unsubscribe?: string }> }) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale = raw as Locale;
  const { token, unsubscribe } = await searchParams;
  const d = await getDictionary(locale);
  let message = d.newsletter.invalidLink;
  if (token && /^[\w-]{20,64}$/.test(token)) {
    const sub = await db.newsletterSubscriber.findUnique({ where: { tokenHash: sha256(token) } });
    if (sub) {
      if (unsubscribe) {
        await db.newsletterSubscriber.update({ where: { id: sub.id }, data: { status: "UNSUBSCRIBED", unsubscribedAt: new Date() } });
        message = d.newsletter.unsubscribed;
      } else {
        await db.newsletterSubscriber.update({ where: { id: sub.id }, data: { status: "CONFIRMED", confirmedAt: new Date() } });
        message = d.newsletter.confirmed;
      }
    }
  }
  return (
    <div className="container-narrow py-32 text-center">
      <p className="font-serif text-3xl">{message}</p>
      <Link href={lp(locale, "/shop")} className="btn-primary mt-10">{d.common.explore}</Link>
    </div>
  );
}
