import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { isLocale, lp, intlLocale, fmt, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { requireUser } from "@/lib/auth/session";
import { pickT } from "@/lib/services/catalog";
import { countryName } from "@/lib/countries";
import { Icon } from "@/components/ui/Icon";

const TONE: Record<string, string> = {
  NEW: "bg-tint text-primary-ink", QUOTED: "bg-primary text-on-primary", ACCEPTED: "bg-success/15 text-success",
  DECLINED: "bg-sand text-muted", CLOSED: "bg-sand text-muted",
};

/**
 * Account → My quotes: every quotation request this customer sent while signed in (trade project quotes, custom pieces,
 * delivery quotes), with its status and the team's reply. Internal admin notes are never selected.
 */
export default async function QuotesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale = raw as Locale;
  const user = await requireUser(locale);
  const d = await getDictionary(locale);
  const a = d.account;
  const quotes = await db.quoteRequest.findMany({
    where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 100,
    select: {
      id: true, type: true, status: true, country: true, options: true, message: true, customerReply: true, repliedAt: true, createdAt: true,
      product: { select: { slug: true, status: true, translations: { where: { locale: { in: [locale, "en"] } }, select: { locale: true, name: true } }, images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } } } },
    },
  });
  const df = new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: "medium" });
  const typeLabel = (t: string) => (t === "TRADE" ? a.quoteTypeTrade : t === "SHIPPING" ? a.quoteTypeShipping : a.quoteTypeCustom);
  const statusLabel = a.quoteStatus as Record<string, string>;

  return (
    <section>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <h2 className="h3">{a.quotes}</h2>
        <Link href={lp(locale, "/trade")} className="link-arrow text-sm">{d.trade.navLabel}</Link>
      </div>
      {quotes.length === 0 ? (
        <div className="card p-8 text-center">
          <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-tint text-primary-ink"><Icon name="mail" size={24} /></span>
          <p className="mx-auto mt-4 max-w-md text-muted">{a.noQuotes}</p>
          <Link href={lp(locale, "/categories")} className="btn-primary mt-6">{d.common.explore}</Link>
        </div>
      ) : (
        <ul className="space-y-4">
          {quotes.map((q) => {
            const o = (q.options ?? {}) as Record<string, unknown>;
            const name = q.product ? pickT(q.product.translations, locale)?.name ?? q.product.slug : null;
            const img = q.product?.images[0]?.url;
            const live = q.product?.status === "PUBLISHED";
            const facts: [string, string][] = [];
            if (o.quantity) facts.push([d.trade.quantity, String(o.quantity)]);
            if (o.deadline) facts.push([d.trade.deadline, df.format(new Date(String(o.deadline)))]);
            facts.push([d.trade.deliverTo, countryName(q.country, locale)]);
            for (const [k, v] of Object.entries(o)) {
              if (q.type !== "TRADE" && typeof v === "string" && v) facts.push([k, v]); // custom-piece options chosen by the customer
            }
            return (
              <li key={q.id} id={q.id} className="overflow-hidden rounded-[24px] border border-line bg-surface shadow-soft">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:p-5">
                  <div className="relative size-16 shrink-0 overflow-hidden rounded-2xl bg-sand">
                    {img ? <Image src={img} alt="" fill sizes="64px" className="object-cover" /> : <Icon name="package" size={22} className="absolute inset-0 m-auto text-muted" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-muted">{typeLabel(q.type)} · {df.format(q.createdAt)}</p>
                    <p className="mt-1 font-serif text-lg leading-snug">
                      {name ? (live ? <Link href={lp(locale, `/product/${q.product!.slug}`)} className="hover:text-primary-ink">{name}</Link> : name) : typeLabel(q.type)}
                    </p>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${TONE[q.status] ?? TONE.NEW}`}>{statusLabel[q.status] ?? q.status}</span>
                </div>
                <div className="grid gap-5 border-t border-line p-4 sm:p-5 md:grid-cols-2">
                  <div>
                    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
                      {facts.map(([k, v]) => <div key={k} className="contents"><dt className="text-muted">{k}</dt><dd>{v}</dd></div>)}
                    </dl>
                    <p className="mt-3 text-xs font-semibold uppercase tracking-[0.08em] text-muted">{a.yourMessage}</p>
                    <p className="mt-1 whitespace-pre-line text-sm leading-relaxed">{q.message}</p>
                  </div>
                  <div className={`rounded-2xl p-4 ${q.customerReply ? "border border-primary/35 bg-tint" : "border border-dashed border-line-strong"}`}>
                    <p className="flex items-center gap-2 text-sm font-semibold"><Icon name="mail" size={15} className="text-primary-ink" />{a.ourReply}</p>
                    {q.customerReply ? (
                      <>
                        <p className="mt-2 whitespace-pre-line text-[0.9375rem] leading-relaxed">{q.customerReply}</p>
                        {q.repliedAt && <p className="mt-2 text-xs text-muted">{fmt(a.repliedOn, { date: df.format(q.repliedAt) })}</p>}
                      </>
                    ) : (
                      <p className="mt-2 text-sm text-muted">{a.awaitingReply}</p>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
