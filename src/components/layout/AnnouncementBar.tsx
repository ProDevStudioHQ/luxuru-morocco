import Link from "next/link";
import { getSetting, tr } from "@/lib/services/settings";
import { lp, type Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n";
import { LocaleCurrency } from "./Header";
import { Icon } from "@/components/ui/Icon";
import { isHex } from "@/lib/theme";

/**
 * Slim utility bar above the header.
 * Mobile: only the admin-editable announcement (hidden when empty).
 * Desktop: help links · announcement · language & currency.
 */
export async function AnnouncementBar({ locale, dict, currencies }: { locale: Locale; dict: Dictionary; currencies: { code: string; name: string }[] }) {
  const a = await getSetting("announcement");
  const text = a.enabled ? tr(a.text, locale) : "";
  const message = text ? (
    a.href ? <Link href={a.href.startsWith("/") ? lp(locale, a.href) : a.href} className="font-medium underline-offset-4 hover:underline">{text}</Link> : <span className="font-medium">{text}</span>
  ) : null;
  // Colours and desktop extras are set in the dashboard (Settings "announcement").
  const style = { ...(isHex(a.background) ? { background: a.background } : {}), ...(isHex(a.textColor) ? { color: a.textColor } : {}) };
  const custom = isHex(a.textColor);
  if (!text && !a.showLinks && !a.showSwitchers) return null;
  return (
    <div style={style} className={`relative z-[55] bg-gradient-to-r from-accent-deep via-accent to-accent-deep text-[0.8125rem] text-white/85 shadow-[inset_0_-1px_0_rgb(0_0_0/0.18)] ${text ? "" : "max-lg:hidden"}`}>
      <div className="container-lm grid min-h-10 grid-cols-1 items-center py-1.5 text-center lg:grid-cols-[1fr_auto_1fr] lg:gap-6">
        <nav aria-label={dict.footer.support} className={`hidden items-center gap-5 ${a.showLinks ? "lg:flex" : ""}`}>
          <Link href={lp(locale, "/track-order")} className="inline-flex items-center gap-1.5 whitespace-nowrap opacity-90 hover:opacity-100 hover:underline underline-offset-4"><Icon name="truck" size={15} className="text-[#ffd38f]" />{dict.footer.trackOrder}</Link>
          <Link href={lp(locale, "/contact")} className="inline-flex items-center gap-1.5 whitespace-nowrap opacity-90 hover:opacity-100 hover:underline underline-offset-4"><Icon name="mail" size={15} className="text-[#ffd38f]" />{dict.nav.contact}</Link>
          <Link href={lp(locale, "/trade")} className="inline-flex items-center gap-1.5 whitespace-nowrap opacity-90 hover:opacity-100 hover:underline underline-offset-4"><Icon name="briefcase" size={15} className="text-[#ffd38f]" />{dict.trade.navLabel}</Link>
        </nav>
        <p className={`flex items-center justify-center gap-2 lg:truncate ${custom ? "" : "text-white"}`}>{message && <Icon name="sparkle" size={14} className="shrink-0 text-[#ffd38f]" />}{message}</p>
        <div className={`hidden justify-end ${a.showSwitchers ? "lg:flex" : ""}`}><LocaleCurrency currencies={currencies} tone="light" /></div>
      </div>
    </div>
  );
}
