import Link from "next/link";
import { getSetting, tr } from "@/lib/services/settings";
import { lp, type Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n";
import { LocaleCurrency } from "./Header";
import { Icon } from "@/components/ui/Icon";
import { isHex } from "@/lib/theme";
import { socialLinks } from "@/lib/social";

/**
 * Slim utility bar above the header.
 * Mobile: the admin-editable announcement (hidden when empty), plus email / phone / social icons when switched on.
 * Desktop: help links, contact, social · announcement · language & currency.
 */
export async function AnnouncementBar({ locale, dict, currencies }: { locale: Locale; dict: Dictionary; currencies: { code: string; name: string }[] }) {
  const [a, contact, social] = await Promise.all([getSetting("announcement"), getSetting("contact"), getSetting("social")]);
  const text = a.enabled ? tr(a.text, locale) : "";
  const message = text ? (
    a.href ? <Link href={a.href.startsWith("/") ? lp(locale, a.href) : a.href} className="font-medium underline-offset-4 hover:underline">{text}</Link> : <span className="font-medium">{text}</span>
  ) : null;
  // Colours and desktop extras are set in the dashboard (Settings "announcement").
  const style = { ...(isHex(a.background) ? { background: a.background } : {}), ...(isHex(a.textColor) ? { color: a.textColor } : {}) };
  const custom = isHex(a.textColor);
  const email = a.showEmail ? contact.email : "";
  const phone = a.showPhone ? contact.phone : "";
  const socials = a.showSocial ? socialLinks(social) : [];
  const extras = !!(email || phone || socials.length);
  if (!text && !a.showLinks && !a.showSwitchers && !extras) return null;
  const item = "inline-flex items-center gap-1.5 whitespace-nowrap opacity-90 hover:opacity-100 hover:underline underline-offset-4";
  const reach = extras ? (
    <div className="flex items-center gap-x-4 gap-y-1 max-lg:flex-wrap max-lg:justify-center">
      {email && <a href={`mailto:${email}`} className={item}><Icon name="mail" size={15} className="text-[#ffd38f]" />{email}</a>}
      {phone && <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className={item} dir="ltr"><Icon name="phone" size={15} className="text-[#ffd38f]" />{phone}</a>}
      {socials.length > 0 && (
        <ul className="flex items-center gap-1" aria-label={dict.footer.social}>
          {socials.map((s) => <li key={s.name}><a href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label} className="flex size-8 items-center justify-center rounded-full opacity-90 transition hover:bg-black/15 hover:opacity-100"><Icon name={s.name} size={16} /></a></li>)}
        </ul>
      )}
    </div>
  ) : null;
  return (
    <div style={style} className={`relative z-[55] bg-gradient-to-r from-accent-deep via-accent to-accent-deep text-[0.8125rem] text-white/85 shadow-[inset_0_-1px_0_rgb(0_0_0/0.18)] ${text || extras ? "" : "max-lg:hidden"}`}>
      <div className="container-lm grid min-h-10 grid-cols-1 items-center py-1.5 text-center lg:grid-cols-[1fr_auto_1fr] lg:gap-6">
        {/* With contact details or social icons on, they take the start side and the help links only show on wide screens. */}
        <div className={`flex items-center gap-5 max-lg:order-2 max-lg:justify-center ${extras ? "" : "max-lg:hidden"}`}>
        {reach}
        <nav aria-label={dict.footer.support} className={`hidden items-center gap-5 ${a.showLinks ? (extras ? "min-[1700px]:flex" : "lg:flex") : ""}`}>
          <Link href={lp(locale, "/track-order")} className="inline-flex items-center gap-1.5 whitespace-nowrap opacity-90 hover:opacity-100 hover:underline underline-offset-4"><Icon name="truck" size={15} className="text-[#ffd38f]" />{dict.footer.trackOrder}</Link>
          <Link href={lp(locale, "/contact")} className="inline-flex items-center gap-1.5 whitespace-nowrap opacity-90 hover:opacity-100 hover:underline underline-offset-4"><Icon name="mail" size={15} className="text-[#ffd38f]" />{dict.nav.contact}</Link>
          <Link href={lp(locale, "/trade")} className="inline-flex items-center gap-1.5 whitespace-nowrap opacity-90 hover:opacity-100 hover:underline underline-offset-4"><Icon name="briefcase" size={15} className="text-[#ffd38f]" />{dict.trade.navLabel}</Link>
        </nav>
        </div>
        <p className={`flex items-center justify-center gap-2 lg:truncate ${custom ? "" : "text-white"}`}>{message && <Icon name="sparkle" size={14} className="shrink-0 text-[#ffd38f]" />}{message}</p>
        <div className={`hidden justify-end ${a.showSwitchers ? "lg:flex" : ""}`}><LocaleCurrency currencies={currencies} tone="light" /></div>
      </div>
    </div>
  );
}
