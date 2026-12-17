import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { ResetForm } from "@/components/account/Forms";
import { authMeta } from "../_meta";

export const generateMetadata = authMeta((d) => d.account.resetTitle);

export default async function ResetPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ token?: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { token } = await searchParams;
  const d = await getDictionary(locale as Locale);
  return (
    <>
      <h1 className="h2 mb-10">{d.account.resetTitle}</h1>
      {token && /^[A-Za-z0-9_-]{20,200}$/.test(token) ? <ResetForm token={token} /> : <p className="notice-error">{d.account.invalidLink}</p>}
    </>
  );
}
