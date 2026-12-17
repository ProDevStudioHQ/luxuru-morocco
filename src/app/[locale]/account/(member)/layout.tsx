import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, lp, fmt, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { requireUser } from "@/lib/auth/session";
import { logoutAction } from "@/app/actions/auth";

export const metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function MemberLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale = raw as Locale;
  const user = await requireUser(locale);
  const d = await getDictionary(locale);
  const a = d.account;
  const nav = [
    ["/account", a.orders], ["/account/addresses", a.addresses], ["/account/profile", a.profile], ["/account/quotes", a.quotes], ["/wishlist", a.wishlist], ["/trade", d.trade.accountLink],
  ] as const;
  return (
    <div className="container-lm py-12 sm:py-16">
      <header className="mb-10 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-8">
        <div>
          <p className="eyebrow">{a.title}</p>
          <h1 className="h2 mt-2">{fmt(a.welcome, { name: user.firstName || user.email })}</h1>
        </div>
        <form action={logoutAction}><input type="hidden" name="locale" value={locale} /><button className="btn-outline btn-sm">{a.logout}</button></form>
      </header>
      <div className="grid gap-10 lg:grid-cols-[220px_1fr]">
        <nav aria-label={a.title} className="scrollbar-none -mx-5 flex gap-2 overflow-x-auto px-5 lg:mx-0 lg:flex-col lg:gap-1 lg:px-0">
          {nav.map(([href, label]) => (
            <Link key={href} href={lp(locale, href)} className="link-quiet shrink-0 rounded-sm border border-line px-4 py-2.5 text-sm lg:border-0 lg:px-0">{label}</Link>
          ))}
        </nav>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
