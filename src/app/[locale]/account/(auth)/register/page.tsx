import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { isLocale, lp, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { getCurrentUser } from "@/lib/auth/session";
import { RegisterForm } from "@/components/account/Forms";
import { authMeta, safeNextParam } from "../_meta";

export const generateMetadata = authMeta((d) => d.account.register);

export default async function RegisterPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ next?: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  if (await getCurrentUser()) redirect(lp(locale as Locale, "/account"));
  const next = safeNextParam((await searchParams).next);
  const d = await getDictionary(locale as Locale);
  return (
    <>
      <p className="eyebrow">{d.account.title}</p>
      <h1 className="h2 mt-3 mb-10">{d.account.register}</h1>
      <RegisterForm next={next} />
      <p className="mt-10 border-t border-line pt-8 text-sm text-muted">
        <Link href={lp(locale as Locale, "/account/login")} className="link">{d.account.login}</Link>
      </p>
    </>
  );
}
