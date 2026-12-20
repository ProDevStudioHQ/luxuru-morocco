import { logoOf, titleCase } from "@/lib/brand";
import Image from "next/image";
import Link from "next/link";
import { Icon, type IconName } from "@/components/ui/Icon";
import { NewsletterForm } from "./NewsletterForm";
import { FooterRegion } from "./FooterRegion";
import { lp, type Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n";
import { getSetting, tr, whatsappNumber } from "@/lib/services/settings";
import { activeProviders } from "@/lib/services/payments";
import type { CategoryNode } from "@/lib/services/catalog";
import { socialLinks } from "@/lib/social";

/**
 * Footer: a row of cards (newsletter · trade program · contact · help), then brand + link columns, then the legal bar,
 * with the brand name as a large faded wordmark. All contact details, socials and payment badges come from settings
 * and active integrations — nothing is shown that is not configured.
 */
/** "LUXURY MOROCCAN" → "Luxury Moroccan" for the italic serif wordmark, like the header. */

export async function Footer({ locale, dict, categories, currencies }: { locale: Locale; dict: Dictionary; categories: CategoryNode[]; currencies: { code: string; name: string }[] }) {
  const [brand, social, contact, wa, footer] = await Promise.all([getSetting("brand"), getSetting("social"), getSetting("contact"), whatsappNumber(), getSetting("footer")]);
  const f = dict.footer;
  const payments = footer.showPayments ? activeProviders().map((p) => p.label) : [];
  const socials = footer.showSocial ? socialLinks(social) : [];
  const note = tr(footer.note, locale);
  const card = "relative overflow-hidden rounded-[26px] border border-white/10 bg-white/[0.04] p-6 backdrop-blur-sm";
  const iconChip = "flex size-11 items-center justify-center rounded-2xl";
  const link = "transition-colors hover:text-white";
  const help: [string, string, IconName][] = [
    ["/track-order", f.trackOrder, "truck"], ["/pages/shipping", f.shipping, "globe"], ["/pages/returns", f.returns, "package"], ["/pages/customs", f.customs, "shield"],
  ];

  const allCards = footer.showNewsletter && footer.showTrade && footer.showContact;

  return (
    <footer className="bg-night relative isolate mt-auto overflow-hidden text-white">
      <div className="bg-night-glow absolute inset-0 -z-10 opacity-80" aria-hidden />
      <div className="grain absolute inset-0 -z-10" aria-hidden />

      {/* Cards — each can be switched off in the dashboard (Settings "footer") */}
      {(footer.showNewsletter || footer.showTrade || footer.showContact) && (
      <div className={`container-lm grid gap-4 pt-16 sm:grid-cols-2 ${allCards ? "lg:grid-cols-12" : "lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none"}`}>
        {footer.showNewsletter && <section className={`${card} sm:col-span-2 ${allCards ? "lg:col-span-5" : "lg:col-span-1"}`} aria-labelledby="ft-news">
          <div className="pointer-events-none absolute -end-16 -top-16 size-56 rounded-full bg-primary/25 blur-3xl" aria-hidden />
          <span className={`${iconChip} bg-primary text-on-primary`}><Icon name="mail" size={20} /></span>
          <h2 id="ft-news" className="mt-5 font-serif text-2xl leading-snug sm:text-[1.75rem]">{dict.home.newsletterTitle}</h2>
          <p className="mt-1.5 text-sm text-white/60">{f.newsletterBody}</p>
          <div className="mt-5 max-w-md"><NewsletterForm tone="light" /></div>
        </section>}

        {footer.showTrade && <Link href={lp(locale, "/trade")} className={`${card} group flex flex-col transition-colors hover:border-glow/50 ${allCards ? "lg:col-span-3" : ""}`}>
          <span className={`${iconChip} bg-white/10 text-glow`}><Icon name="briefcase" size={20} /></span>
          <p className="mt-5 font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-glow">B2B</p>
          <h2 className="mt-1 font-serif text-xl leading-snug">{dict.trade.forPros}</h2>
          <p className="mt-1.5 text-sm text-white/60">{dict.trade.forProsBody}</p>
          <span className="mt-auto inline-flex items-center gap-2 pt-5 text-sm font-semibold text-glow">{dict.trade.formTitle}<Icon name="arrowRight" size={15} className="flip-rtl transition-transform group-hover:translate-x-1 rtl:group-hover:-translate-x-1" /></span>
        </Link>}

        {footer.showContact && <section className={`${card} flex flex-col ${allCards ? "lg:col-span-4" : ""}`} aria-labelledby="ft-contact">
          <span className={`${iconChip} bg-accent text-white`}><Icon name="phone" size={20} /></span>
          <h2 id="ft-contact" className="mt-5 font-serif text-xl">{dict.contact.title}</h2>
          <p className="mt-1.5 text-sm text-white/60">{f.contactBody}</p>
          <ul className="mt-4 space-y-2 text-[0.9375rem] text-white/80">
            {contact.email && <li className="flex items-center gap-2.5"><Icon name="mail" size={15} className="text-glow" /><a className={link} href={`mailto:${contact.email}`}>{contact.email}</a></li>}
            {contact.phone && <li className="flex items-center gap-2.5"><Icon name="phone" size={15} className="text-glow" /><a className={link} href={`tel:${contact.phone.replace(/\s/g, "")}`} dir="ltr">{contact.phone}</a></li>}
            {wa && <li className="flex items-center gap-2.5"><Icon name="whatsapp" size={15} className="text-glow" /><a className={link} href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer">{f.whatsapp}</a></li>}
            {tr(contact.hours, locale) && <li className="flex items-start gap-2.5"><Icon name="clock" size={15} className="mt-1 text-glow" /><span className="whitespace-pre-line text-white/60">{tr(contact.hours, locale)}</span></li>}
          </ul>
          <Link href={lp(locale, "/contact")} className="btn-light btn-sm mt-auto self-start">{f.faq}<Icon name="arrowRight" size={14} className="flip-rtl" /></Link>
        </section>}
      </div>
      )}

      {/* Help shortcuts */}
      {footer.showHelp && <nav aria-label={f.helpTitle} className="container-lm mt-4">
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {help.map(([href, label, icon]) => (
            <li key={href}>
              <Link href={lp(locale, href)} className="group flex h-full items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3.5 text-sm font-medium text-white/80 transition-colors hover:border-white/25 hover:text-white">
                <Icon name={icon} size={18} className="shrink-0 text-glow" /><span className="min-w-0 flex-1">{label}</span>
                <Icon name="arrowRight" size={14} className="flip-rtl shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
              </Link>
            </li>
          ))}
        </ul>
      </nav>}

      {/* Brand + links */}
      <div className="container-lm grid gap-10 pt-14 pb-10 sm:grid-cols-2 lg:grid-cols-12">
        <div className="sm:col-span-2 lg:col-span-4">
          <p><Image src={logoOf(brand.logoUrl)} alt={brand.name} width={256} height={256} className="size-28 rounded-full object-cover ring-1 ring-glow/40 sm:size-32" /></p>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/60">{tr(brand.description, locale)}</p>
          {socials.length > 0 && (
            <ul className="mt-6 flex flex-wrap gap-2" aria-label={f.social}>
              {socials.map((s) => <li key={s.name}><a href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label} className="btn-icon border border-white/15 bg-white/5 hover:border-glow hover:text-glow"><Icon name={s.name} size={18} /></a></li>)}
            </ul>
          )}
        </div>
        <nav aria-label={f.collections} className="lg:col-span-3">
          <p className="mb-4 font-mono text-xs uppercase tracking-[0.08em] text-glow">{f.collections}</p>
          <ul className="grid grid-cols-1 gap-2.5 text-[0.9375rem] text-white/65">
            <li><Link className={link} href={lp(locale, "/shop")}>{dict.nav.shopAll}</Link></li>
            {categories.map((c) => <li key={c.slug}><Link className={link} href={lp(locale, `/shop/${c.slug}`)}>{c.name}</Link></li>)}
          </ul>
        </nav>
        <nav aria-label={f.company} className="lg:col-span-2">
          <p className="mb-4 font-mono text-xs uppercase tracking-[0.08em] text-glow">{f.company}</p>
          <ul className="space-y-2.5 text-[0.9375rem] text-white/65">
            <li><Link className={link} href={lp(locale, "/about")}>{dict.nav.story}</Link></li>
            <li><Link className={link} href={lp(locale, "/journal")}>{dict.nav.journal}</Link></li>
            <li><Link className={link} href={lp(locale, "/trade")}>{dict.trade.navLabel}</Link></li>
            <li><Link className={link} href={lp(locale, "/contact")}>{dict.nav.contact}</Link></li>
          </ul>
        </nav>
        <nav aria-label={f.legal} className="lg:col-span-3">
          <p className="mb-4 font-mono text-xs uppercase tracking-[0.08em] text-glow">{f.legal}</p>
          <ul className="space-y-2.5 text-[0.9375rem] text-white/65">
            <li><Link className={link} href={lp(locale, "/pages/terms")}>{f.terms}</Link></li>
            <li><Link className={link} href={lp(locale, "/pages/privacy")}>{f.privacy}</Link></li>
            <li><Link className={link} href={lp(locale, "/pages/cookies")}>{f.cookies}</Link></li>
          </ul>
        </nav>
      </div>

      {note && <p className="container-lm whitespace-pre-line pb-8 text-center text-sm leading-relaxed text-white/60">{note}</p>}

      {/* Large faded wordmark */}
      <p className="brandmark pointer-events-none select-none overflow-hidden whitespace-nowrap text-center text-[clamp(3rem,12vw,11rem)] leading-[0.85] text-white/[0.06]" dir="ltr" aria-hidden>{titleCase(brand.name.length > 16 ? brand.name.split(" ")[0] : brand.name)}</p>

      {/* Legal bar */}
      <div className="border-t border-white/10">
        <div className="container-lm flex flex-col gap-5 py-6 text-[0.8125rem] text-white/55 lg:flex-row lg:items-center lg:justify-between">
          <p>© {new Date().getFullYear()} {brand.legalName || brand.name}. {f.rights}</p>
          {payments.length > 0 && (
            <p className="flex flex-wrap items-center gap-2"><Icon name="lock" size={13} /><span>{f.payments}:</span>{payments.map((p) => <span key={p} className="rounded-full border border-white/15 px-2.5 py-0.5 font-medium text-white/80">{p}</span>)}</p>
          )}
          <FooterRegion currencies={currencies} label={f.region} />
        </div>
      </div>
    </footer>
  );
}
