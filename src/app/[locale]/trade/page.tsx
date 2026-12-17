import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, lp, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { alternates } from "@/lib/seo";
import { BUSINESS_TYPES } from "@/lib/trade";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Reveal } from "@/components/home/Reveal";
import { Breadcrumbs } from "@/components/catalog/Breadcrumbs";
import { TradeApplyForm } from "@/components/trade/TradeForms";

export const dynamic = "force-dynamic"; // shows the signed-in visitor's application status

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const d = await getDictionary(locale);
  return { title: d.trade.navLabel, description: d.trade.body, alternates: alternates(locale, "/trade") };
}

/** B2B landing page: what the trade program offers, how to join, and the application / status for signed-in visitors. */
export default async function TradePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale = raw as Locale;
  const [d, user] = await Promise.all([getDictionary(locale), getCurrentUser()]);
  const t = d.trade;
  const tt = t as Record<string, string>;
  const account = user ? await db.tradeAccount.findUnique({ where: { userId: user.id } }) : null;
  const benefits: { icon: IconName; title: string; body: string }[] = [
    { icon: "mail", title: t.b1Title, body: t.b1Body },
    { icon: "ruler", title: t.b2Title, body: t.b2Body },
    { icon: "truck", title: t.b3Title, body: t.b3Body },
  ];
  const next = encodeURIComponent(lp(locale, "/trade"));

  return (
    <div className="pb-20">
      <section className="container-lm pt-4 sm:pt-6">
        <Breadcrumbs items={[{ name: d.catalog.breadcrumbHome, href: lp(locale) }, { name: t.navLabel, href: lp(locale, "/trade") }]} />
        <div className="bg-night-glow grain relative isolate mt-4 overflow-hidden rounded-[32px] px-6 py-14 text-white sm:px-12 sm:py-20">
          <div className="aurora -z-10 opacity-60" aria-hidden />
          <p className="font-mono text-xs uppercase tracking-[0.08em] text-glow">{t.eyebrow}</p>
          <h1 className="h1 mt-4 max-w-3xl text-balance">{t.title}</h1>
          <p className="mt-5 max-w-2xl text-[1.0625rem] leading-relaxed text-white/75">{t.body}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#apply" className="btn-solid-light">{t.formTitle}<Icon name="arrowRight" size={16} className="flip-rtl" /></a>
            <Link href={lp(locale, "/categories")} className="btn-light">{t.browse}</Link>
          </div>
          <div className="mt-10">
            <p className="text-sm text-white/60">{t.madeFor}</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {BUSINESS_TYPES.filter((b) => b !== "OTHER").map((b) => <li key={b} className="rounded-full border border-white/15 bg-white/8 px-3.5 py-1.5 text-sm">{tt[`type_${b}`]}</li>)}
            </ul>
          </div>
        </div>
      </section>

      <section className="container-lm pt-16 sm:pt-20" aria-label={t.eyebrow}>
        <Reveal as="ul" stagger className="grid gap-4 md:grid-cols-3">
          {benefits.map((b) => (
            <li key={b.title} className="spotlight lift rounded-[26px] border border-line bg-surface p-6 sm:p-7">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-primary text-on-primary"><Icon name={b.icon} size={22} /></span>
              <h2 className="mt-5 font-serif text-2xl leading-snug">{b.title}</h2>
              <p className="mt-2 leading-relaxed text-muted">{b.body}</p>
            </li>
          ))}
        </Reveal>
      </section>

      <section id="apply" className="container-lm scroll-mt-28 pt-16 sm:pt-20" aria-labelledby="apply-title">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div>
            <p className="eyebrow">{t.howTitle}</p>
            <h2 id="apply-title" className="h1 mt-3 text-balance">{t.formTitle}</h2>
            <ol className="mt-8 space-y-4">
              {[t.s1, t.s2, t.s3].map((s, i) => (
                <li key={i} className="flex gap-4">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-ink font-mono text-sm text-surface">{i + 1}</span>
                  <p className="pt-2 leading-relaxed">{s}</p>
                </li>
              ))}
            </ol>
          </div>
          <div className="rounded-[28px] border border-line bg-surface p-6 shadow-soft sm:p-8">
            {!user ? (
              <div className="py-6 text-center">
                <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-tint text-primary-ink"><Icon name="user" size={24} /></span>
                <p className="mx-auto mt-5 max-w-sm text-lg">{t.signInFirst}</p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <Link href={`${lp(locale, "/account/login")}?next=${next}`} className="btn-primary">{t.signIn}</Link>
                  <Link href={lp(locale, "/account/register")} className="btn-outline">{t.register}</Link>
                </div>
              </div>
            ) : account?.status === "APPROVED" ? (
              <Status icon="check" tone="bg-success/15 text-success" title={t.statusApproved} body={t.approvedBody}>
                <Link href={lp(locale, "/categories")} className="btn-primary mt-6">{t.browse}<Icon name="arrowRight" size={16} className="flip-rtl" /></Link>
              </Status>
            ) : account?.status === "PENDING" ? (
              <Status icon="clock" tone="bg-tint text-primary-ink" title={t.statusPending} body={`${account.companyName} · ${t.pendingBody}`} />
            ) : (
              <>
                {account?.status === "REJECTED" && (
                  <div className="mb-6 rounded-2xl border border-line bg-tint p-4 text-sm">
                    <p className="font-semibold">{t.statusRejected}</p>
                    {account.adminNote && <p className="mt-1 whitespace-pre-line">{account.adminNote}</p>}
                    <p className="mt-1 text-muted">{t.rejectedBody}</p>
                  </div>
                )}
                <h3 className="mb-5 font-serif text-2xl">{t.formTitle}</h3>
                <TradeApplyForm defaults={account ?? undefined} />
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

function Status({ icon, tone, title, body, children }: { icon: IconName; tone: string; title: string; body: string; children?: React.ReactNode }) {
  return (
    <div className="py-6 text-center" role="status">
      <span className={`mx-auto flex size-14 items-center justify-center rounded-full ${tone}`}><Icon name={icon} size={24} /></span>
      <h3 className="mt-5 font-serif text-2xl">{title}</h3>
      <p className="mx-auto mt-2 max-w-md leading-relaxed text-muted">{body}</p>
      {children}
    </div>
  );
}
