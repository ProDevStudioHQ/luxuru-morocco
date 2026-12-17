import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { isLocale, lp, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { getCurrentUser } from "@/lib/auth/session";
import { LoginForm } from "@/components/account/Forms";
import { authMeta, safeNextParam } from "../_meta";

export const generateMetadata = authMeta((d) => d.account.login);

export default async function LoginPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ next?: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  if (await getCurrentUser()) redirect(lp(locale as Locale, "/account"));
  const next = safeNextParam((await searchParams).next);
  const d = await getDictionary(locale as Locale);
  return (
    <>
      <p className="eyebrow">{d.account.title}</p>
      <h1 className="h2 mt-3 mb-10">{d.account.login}</h1>
      <LoginForm next={next} />
      <p className="mt-10 border-t border-line pt-8 text-sm text-muted">
        <Link href={lp(locale as Locale, `/account/register${next ? `?next=${encodeURIComponent(next)}` : ""}`)} className="link">{d.account.register}</Link>
        <span className="mx-3">·</span>
        <Link href={lp(locale as Locale, "/track-order")} className="link">{d.account.trackTitle}</Link>
      </p>
    </>
  );
}
