import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { requireUser } from "@/lib/auth/session";
import { ProfileForm } from "@/components/account/Forms";

export default async function ProfilePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale = raw as Locale;
  const u = await requireUser(locale);
  const d = await getDictionary(locale);
  return (
    <section>
      <h2 className="h3 mb-8">{d.account.profile}</h2>
      <ProfileForm user={{ firstName: u.firstName ?? "", lastName: u.lastName ?? "", phone: u.phone ?? "", email: u.email, marketingConsent: u.marketingConsent }} />
    </section>
  );
}
