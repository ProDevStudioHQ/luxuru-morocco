import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { ForgotForm } from "@/components/account/Forms";
import { authMeta } from "../_meta";

export const generateMetadata = authMeta((d) => d.account.resetTitle);

export default async function ForgotPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const d = await getDictionary(locale as Locale);
  return (
    <>
      <h1 className="h2 mb-10">{d.account.resetTitle}</h1>
      <ForgotForm />
    </>
  );
}
