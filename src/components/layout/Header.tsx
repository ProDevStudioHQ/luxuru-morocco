"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Flag, LOCALE_FLAG, CURRENCY_FLAG, hasFlag } from "@/components/ui/Flag";
import { Icon } from "@/components/ui/Icon";
import { useShop } from "./ShopProvider";
import { localeNames, locales, lp, fmt, type Locale } from "@/lib/i18n/config";
import { setCurrencyAction } from "@/app/actions/shop";
import { ThemeToggle } from "./ThemeToggle";
import { categoryIcon } from "@/lib/category-icons";

export type NavCategory = { slug: string; name: string; imageUrl: string | null; children: { slug: string; name: string; imageUrl: string | null }[] };
type Props = { brandName: string; logoUrl: string | null; categories: NavCategory[]; currencies: { code: string; name: string }[]; signedIn: boolean; extraLinks?: { label: string; href: string }[]; showContact?: boolean; showShop?: boolean };
type NavItem = { label: string; href: string; mega?: NavCategory; className?: string; compact?: boolean };

/**
 * Modern e-commerce header: solid white, sticky.
 * Row 1: menu (mobile) · brand · search field (desktop) · account / wishlist / bag.
 * Row 2 (desktop): category navigation with mega-menus.
 */
export function Header({ brandName, logoUrl, categories, currencies, signedIn, extraLinks = [], showContact = true, showShop = true }: Props) {
  const { locale, dict, cart, setDrawerOpen, wishlist } = useShop();
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [mega, setMega] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 8);
      // Hide while scrolling down past the first screen, show again on any scroll up.
      if (y > 240 && y > lastY + 6) setHidden(true);
      else if (y < lastY - 6 || y <= 240) setHidden(false);
      lastY = y;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  // Close menus on navigation (adjust state during render instead of in an effect).
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) { setLastPath(pathname); setMega(null); setMobileOpen(false); setSearchOpen(false); }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setMega(null); setSearchOpen(false); setMobileOpen(false); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => { document.body.style.overflow = mobileOpen || searchOpen ? "hidden" : ""; }, [mobileOpen, searchOpen]);

  const openMega = (slug: string) => { if (closeTimer.current) clearTimeout(closeTimer.current); setMega(slug); };
  const scheduleClose = () => { closeTimer.current = setTimeout(() => setMega(null), 160); };

  const home = lp(locale);
  // Every published top-level category gets its own menu item (short label when the dictionary has one).
  const rooms = dict.nav.rooms as Record<string, string>;
  const categoryItems: NavItem[] = categories.map((c) => ({ label: rooms[c.slug] ?? c.name, href: lp(locale, `/shop/${c.slug}`), mega: c.children.length ? c : undefined, compact: true }));
  const shopItem: NavItem = { label: dict.nav.shop, href: lp(locale, "/categories"), mega: { slug: ALL, name: dict.nav.shopAll, imageUrl: null, children: categories.map((c) => ({ slug: c.slug, name: c.name, imageUrl: c.imageUrl })) } };
  // Desktop pill: Shop (panel with every category) + one item per category + Contact. Home is the wordmark;
  // Our Story and Journal live in the footer and the mobile menu (the pill has no room for them).
  // Which items appear is set in the dashboard (Settings "navigation"): hidden categories, extra links, Shop and Contact.
  const extraItems: NavItem[] = extraLinks.map((l) => ({ label: l.label, href: l.href, compact: true }));
  const navItems: NavItem[] = [...(showShop ? [shopItem] : []), ...categoryItems, ...extraItems, ...(showContact ? [{ label: dict.nav.contact, href: lp(locale, "/contact") }] : [])];
  const mobileItems: NavItem[] = [
    { label: dict.nav.home, href: home },
    { label: dict.nav.shopAll, href: lp(locale, "/shop") },
    ...categoryItems.map((i) => ({ ...i, label: categories.find((c) => i.href.endsWith(`/${c.slug}`))?.name ?? i.label })),
    ...extraItems,
    { label: dict.trade.navLabel, href: lp(locale, "/trade") },
    { label: dict.nav.story, href: lp(locale, "/about") },
    { label: dict.nav.journal, href: lp(locale, "/journal") },
    { label: dict.nav.contact, href: lp(locale, "/contact") },
  ];
  const activeMega = navItems.find((n) => n.mega?.slug === mega)?.mega;
  const shopRoot = lp(locale, "/shop");
  const isActive = (href: string) => pathname === href || (href !== shopRoot && href !== home && pathname.startsWith(`${href}/`));

  return (
    <>
      <header
        data-hidden={hidden && !mega && !mobileOpen && !searchOpen}
        onFocusCapture={() => setHidden(false)}
        className="site-header sticky top-0 z-50 px-3 pt-3 text-white sm:px-5"
        onMouseLeave={scheduleClose}
      >
        {/* One floating glass pill: brand · navigation (xl+) · actions */}
        <div className={`mx-auto flex h-14 max-w-[1400px] items-center gap-2 rounded-full border ps-2 pe-1.5 backdrop-blur-xl backdrop-saturate-150 transition-[background-color,box-shadow] duration-300 sm:h-16 sm:ps-5 sm:pe-2 xl:gap-3 2xl:gap-6 ${scrolled ? "border-white/12 bg-night/80 shadow-[0_18px_44px_-18px_rgb(0_0_0/0.65)]" : "border-white/10 bg-night/70"}`}>
          <button type="button" className="btn-icon shrink-0 hover:bg-white/10 sm:-ms-3 xl:hidden" aria-label={dict.nav.openMenu} aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)}>
            <Icon name="menu" size={22} />
          </button>

          <Link href={home} className="flex min-w-0 shrink items-center xl:shrink-0" aria-label={brandName}>
            {logoUrl ? (
              <Image src={logoUrl} alt={brandName} width={180} height={44} className="h-8 w-auto lg:h-9" priority />
            ) : (
              <span className="brandmark truncate whitespace-nowrap text-[1.25rem] leading-none sm:text-[1.625rem]" dir="ltr">{titleCase(brandName)}</span>
            )}
          </Link>

          <nav aria-label="Primary" className="mx-auto hidden xl:block">
            <ul className="flex items-center gap-0.5">
              {navItems.map((item) => (
                <NavLink key={item.href} item={item} current={isActive(item.href)} open={mega === item.mega?.slug} onOpen={openMega} onClose={scheduleClose} />
              ))}
            </ul>
          </nav>

          <div className="ms-auto flex shrink-0 items-center gap-0.5 sm:gap-1 xl:ms-0">
            <button type="button" className={`${iconBtn} inline-flex`} aria-label={dict.nav.search} title={dict.nav.search} onClick={() => setSearchOpen(true)}><Icon name="search" size={19} /></button>
            <ThemeToggle className="text-white/80 hover:text-white" />
            <Link href={lp(locale, signedIn ? "/account" : "/account/login")} className={`${iconBtn} hidden sm:inline-flex`} aria-label={dict.nav.account} title={dict.nav.account}><Icon name="user" size={19} /></Link>
            <Link href={lp(locale, "/wishlist")} className={`${iconBtn} relative hidden sm:inline-flex`} aria-label={`${dict.nav.wishlist} (${wishlist.size})`} title={dict.nav.wishlist}>
              <Icon name="heart" size={19} />
              {wishlist.size > 0 && <Count n={wishlist.size} />}
            </Link>
            <button type="button" className="relative ms-1 inline-flex h-11 items-center gap-2 rounded-full bg-[#efe7da] ps-3 pe-1.5 text-sm font-semibold text-[#1a1511] transition-colors hover:bg-white sm:ps-4 sm:pe-2" aria-label={`${dict.nav.bag} (${cart.count})`} title={dict.nav.bag} onClick={() => setDrawerOpen(true)}>
              <Icon name="bag" size={18} className="sm:hidden" />
              <span className="hidden sm:inline">{dict.nav.bag}</span>
              <span className="flex size-7 items-center justify-center rounded-full bg-primary font-mono text-xs font-medium text-on-primary" aria-hidden>{cart.count > 99 ? "99+" : cart.count}</span>
            </button>
          </div>
        </div>

        {activeMega && (
          <div className="absolute inset-x-0 top-full px-4 pt-3 animate-[fade_.18s_ease-out_both]" onMouseEnter={() => openMega(activeMega.slug)} onMouseLeave={scheduleClose}>
            <div className="mx-auto max-w-[1360px] overflow-hidden rounded-[28px] border border-white/12 bg-night-glow text-white shadow-[0_30px_70px_-30px_rgb(15_11_7/0.8)]">
              {activeMega.slug === ALL ? <AllCategoriesPanel categories={categories} /> : <MegaPanel cat={activeMega} />}
            </div>
          </div>
        )}
      </header>

      {searchOpen && <SearchOverlay onClose={() => setSearchOpen(false)} />}
      {mobileOpen && <MobileMenu items={mobileItems} currencies={currencies} signedIn={signedIn} onClose={() => setMobileOpen(false)} brandName={brandName} />}
    </>
  );
}

const ALL = "__all";

/** "Shop" mega menu: every category with its subcategories, in columns. */
function AllCategoriesPanel({ categories }: { categories: NavCategory[] }) {
  const { locale, dict } = useShop();
  return (
    <div id="mega" className="max-h-[calc(100svh-7rem)] overflow-y-auto p-6 lg:p-7">
      <div className="mb-6 flex items-center justify-between gap-4">
        <p className="font-mono text-xs uppercase tracking-[0.08em] text-glow">{dict.nav.shopByCategory}</p>
        <Link href={lp(locale, "/shop")} className="btn-solid-light btn-sm">{dict.nav.shopAll}<Icon name="arrowRight" size={15} className="flip-rtl" /></Link>
      </div>
      <ul className="grid grid-cols-4 gap-x-6 gap-y-6">
        {categories.map((c) => (
          <li key={c.slug} className="min-w-0">
            <Link href={lp(locale, `/shop/${c.slug}`)} className="group flex items-center gap-3">
              <span className="relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white/8 text-glow">
                {c.imageUrl ? <Image src={c.imageUrl} alt="" fill sizes="44px" className="object-cover" /> : <Icon name={categoryIcon(c.slug)} size={20} />}
              </span>
              <span className="min-w-0 font-serif text-[1.125rem] leading-tight text-white transition-colors group-hover:text-glow">{c.name}</span>
            </Link>
            <ul className="mt-3 space-y-0.5 border-s border-white/10 ps-3">
              {c.children.slice(0, 5).map((x) => (
                <li key={x.slug}><Link href={lp(locale, `/shop/${x.slug}`)} className="block truncate rounded-md py-1 text-[0.875rem] text-white/65 transition-colors hover:text-white">{x.name}</Link></li>
              ))}
              {c.children.length > 5 && (
                <li><Link href={lp(locale, `/shop/${c.slug}`)} className="block py-1 font-mono text-xs text-glow hover:underline">+{c.children.length - 5} · {dict.nav.viewAll}</Link></li>
              )}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}

const iconBtn = "size-10 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/10 hover:text-white sm:size-11";

/** "LUXURY MOROCCAN" → "Luxury Moroccan" for the italic serif wordmark (the configured name stays the accessible label). */
const titleCase = (s: string) => s.toLowerCase().replace(/(^|\s)(\p{L})/gu, (_, sp: string, c: string) => sp + c.toUpperCase());

function Count({ n }: { n: number }) {
  return (
    <span className="absolute -end-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1 text-[0.625rem] font-bold leading-none text-white ring-2 ring-night" aria-hidden>
      {n > 99 ? "99+" : n}
    </span>
  );
}

function NavLink({ item, current, open, onOpen, onClose }: { item: NavItem; current: boolean; open: boolean; onOpen: (s: string) => void; onClose: () => void }) {
  const id = useId();
  const on = current || open;
  const base = `relative inline-flex h-9 items-center whitespace-nowrap rounded-full px-2.5 text-[0.8125rem] font-medium 2xl:px-3.5 2xl:text-[0.875rem] transition-colors ${on ? "bg-white/12 text-white" : "text-white/75 hover:bg-white/8 hover:text-white"}`;
  const dot = current ? <span className="me-2 size-1.5 rounded-full bg-glow" aria-hidden /> : null;
  if (!item.mega) return <li className={item.className}><Link href={item.href} className={base} aria-current={current ? "page" : undefined}>{dot}{item.label}</Link></li>;
  const slug = item.mega.slug;
  return (
    <li className={`flex items-center ${item.className ?? ""}`} onMouseEnter={() => onOpen(slug)} onMouseLeave={onClose}>
      <span className={`${base} gap-1 ${item.compact ? "" : "!pe-1.5"}`}>
        <Link href={item.href} className="inline-flex items-center" aria-describedby={id} aria-current={current ? "page" : undefined}>{dot}{item.label}</Link>
        <button type="button" className={`${item.compact ? "hidden" : "inline-flex"} size-7 items-center justify-center rounded-full transition-colors ${open ? "bg-glow text-night" : "hover:bg-white/15"}`} aria-expanded={open} aria-controls="mega" aria-label={item.label} onClick={() => (open ? onClose() : onOpen(slug))}>
          <Icon name="chevronDown" size={14} className={`transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      </span>
      <span id={id} hidden>{item.label}</span>
    </li>
  );
}

const tileTones = ["bg-glow text-night", "bg-accent text-white", "bg-amber text-white", "bg-sky text-white"];

function MegaPanel({ cat }: { cat: NavCategory }) {
  const { locale, dict } = useShop();
  const withImg = cat.children.filter((c) => c.imageUrl);
  const tiles = (cat.imageUrl && withImg.length < 3 ? [{ slug: cat.slug, name: cat.name, imageUrl: cat.imageUrl }, ...withImg] : withImg).slice(0, 3);
  return (
    <div id="mega" className="grid gap-8 p-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,2fr)] lg:p-8">
      <div>
        <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-glow"><Icon name="sparkle" size={13} />{cat.name}</p>
        <ul className="mt-5 grid grid-cols-2 gap-2">
          {cat.children.map((c, i) => (
            <li key={c.slug}>
              <Link href={lp(locale, `/shop/${c.slug}`)} className="group flex items-center gap-3 rounded-2xl border border-transparent px-2.5 py-2 text-[0.9375rem] font-medium text-white/85 transition-colors hover:border-white/12 hover:bg-white/8 hover:text-white">
                <span className={`flex size-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${tileTones[i % tileTones.length]}`} aria-hidden>{c.name.charAt(0)}</span>
                <span className="min-w-0 truncate">{c.name}</span>
              </Link>
            </li>
          ))}
        </ul>
        <Link href={lp(locale, `/shop/${cat.slug}`)} className="btn-solid-light btn-sm mt-6">{dict.nav.viewAll}<Icon name="arrowRight" size={15} className="flip-rtl" /></Link>
      </div>
      <ul className="grid grid-cols-3 gap-4">
        {tiles.map((c) => (
          <li key={c.slug}>
            <Link href={lp(locale, `/shop/${c.slug}`)} className="glass group block rounded-[22px] p-2.5 transition-colors hover:border-white/35">
              <div className="frame zoom-on-hover aspect-[4/5] rounded-2xl bg-white/5">
                {c.imageUrl && <Image src={c.imageUrl} alt="" fill sizes="20vw" className="object-cover" />}
              </div>
              <p className="flex items-center justify-between gap-2 px-1.5 pb-1 pt-3 text-sm font-semibold">
                <span className="min-w-0 truncate">{fmt(dict.nav.exploreCategory, { name: c.name })}</span>
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-white/25 transition-colors group-hover:border-glow group-hover:bg-glow group-hover:text-night"><Icon name="arrowRight" size={13} className="flip-rtl" /></span>
              </p>
            </Link>
          </li>
        ))}
        {Array.from({ length: Math.max(0, 3 - tiles.length) }, (_, i) => (
          <li key={`promo-${i}`}>
            <Link href={lp(locale, [`/shop/${cat.slug}`, "/contact", "/categories"][i % 3])} className="glass group flex h-full flex-col justify-between rounded-[22px] p-5 transition-colors hover:border-white/35">
              <span className={`flex size-12 items-center justify-center rounded-2xl ${["bg-glow text-night", "bg-accent text-white", "bg-white/12 text-glow"][i % 3]}`}><Icon name={(["grid", "hand", "sparkle"] as const)[i % 3]} size={22} /></span>
              <span>
                <span className="block text-lg font-semibold leading-snug">{[dict.nav.viewAll, dict.nav.contact, dict.catalog.allCategories][i % 3]}</span>
                <span className="mt-1 block text-sm text-white/65">{[cat.name, dict.footer.support, dict.nav.shopByCategory][i % 3]}</span>
                <span className="mt-4 flex size-9 items-center justify-center rounded-full border border-white/25 transition-colors group-hover:border-glow group-hover:bg-glow group-hover:text-night"><Icon name="arrowRight" size={15} className="flip-rtl" /></span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}


/** Language + currency pickers. `tone="light"` = on a dark background. `placement="up"` opens above (footer, drawer). */
export function LocaleCurrency({ currencies, tone = "current", placement = "down" }: { currencies: { code: string; name: string }[]; compact?: boolean; tone?: "current" | "light"; placement?: "down" | "up" }) {
  const { locale, dict, money } = useShop();
  const pathname = usePathname();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const switchTo = (l: Locale) => {
    const rest = pathname.replace(/^\/(en|fr|ar)(?=\/|$)/, "");
    return `/${l}${rest}${typeof window !== "undefined" ? window.location.search : ""}`;
  };
  return (
    <div className="flex items-center gap-2">
      <Picker
        label={dict.nav.language} tone={tone} placement={placement}
        trigger={<><Flag code={LOCALE_FLAG[locale]} className="h-3.5 w-5" />{localeNames[locale]}</>}
        options={locales.map((l) => ({ value: l, selected: l === locale, main: localeNames[l], sub: l.toUpperCase(), badge: <Flag code={LOCALE_FLAG[l]} className="h-5 w-[1.875rem]" /> }))}
        onSelect={(v) => { window.location.href = switchTo(v as Locale); }}
      />
      {currencies.length > 1 && (
        <Picker
          label={dict.nav.currency} tone={tone} placement={placement} busy={pending}
          trigger={<>{hasFlag(CURRENCY_FLAG[money.code]) ? <Flag code={CURRENCY_FLAG[money.code]} className="h-3.5 w-5" /> : <span className={`flex size-5 items-center justify-center rounded-full text-[0.625rem] font-bold ${tone === "light" ? "bg-glow text-night" : "bg-primary text-on-primary"}`} aria-hidden>{symbolOf(money.code, locale).slice(0, 2)}</span>}{money.code}</>}
          options={currencies.map((c) => ({ value: c.code, selected: c.code === money.code, main: `${c.code} · ${symbolOf(c.code, locale)}`, sub: c.name, badge: hasFlag(CURRENCY_FLAG[c.code]) ? <Flag code={CURRENCY_FLAG[c.code]} className="h-5 w-[1.875rem]" /> : <span className="flex size-8 items-center justify-center rounded-lg bg-tint text-[0.8125rem] font-bold text-primary-ink">{symbolOf(c.code, locale).slice(0, 3)}</span> }))}
          onSelect={async (v) => { setPending(true); await setCurrencyAction(v); router.refresh(); setPending(false); }}
        />
      )}
    </div>
  );
}

function symbolOf(code: string, locale: string) {
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency: code, currencyDisplay: "narrowSymbol" }).formatToParts(0).find((p) => p.type === "currency")?.value ?? code;
  } catch { return code; }
}

type PickerOption = { value: string; selected: boolean; main: string; sub?: string; badge: React.ReactNode };

function Picker({ label, trigger, options, onSelect, tone, placement, busy = false }: { label: string; trigger: React.ReactNode; options: PickerOption[]; onSelect: (v: string) => void; tone: "current" | "light"; placement: "down" | "up"; busy?: boolean }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const listId = useId();
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); btn.current?.focus(); } };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    wrap.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus();
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);
  const onListKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const items = Array.from(wrap.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') ?? []);
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
  };
  const triggerCls = tone === "light"
    ? `border-white/15 bg-white/8 text-white hover:border-white/35 hover:bg-white/14 ${open ? "border-glow/70 bg-white/14" : ""}`
    : `border-line-strong bg-surface text-ink hover:border-primary ${open ? "border-primary" : ""}`;
  return (
    <div ref={wrap} className="relative">
      <button ref={btn} type="button" aria-haspopup="menu" aria-expanded={open} aria-controls={listId} aria-label={label} aria-busy={busy}
        className={`inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-[0.8125rem] font-semibold transition-colors ${triggerCls}`}
        onClick={() => setOpen((o) => !o)}>
        {trigger}
        <Icon name="chevronDown" size={13} className={`opacity-70 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div id={listId} role="menu" aria-label={label} onKeyDown={onListKey}
          className={`absolute end-0 z-[70] w-60 overflow-hidden rounded-2xl border border-line bg-surface p-1.5 text-start text-ink shadow-lift animate-fade ${placement === "up" ? "bottom-full mb-2" : "top-full mt-2"}`}>
          <p className="px-3 pb-1.5 pt-2 text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">{label}</p>
          {options.map((o) => (
            <button key={o.value} type="button" role="menuitemradio" aria-checked={o.selected}
              className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-start text-sm transition-colors focus:outline-none focus-visible:bg-tint ${o.selected ? "bg-tint" : "hover:bg-tint/70"}`}
              onClick={() => { setOpen(false); if (!o.selected) onSelect(o.value); }}>
              {o.badge}
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{o.main}</span>
                {o.sub && <span className="block truncate text-xs text-muted">{o.sub}</span>}
              </span>
              {o.selected && <span className="flex size-6 items-center justify-center rounded-full bg-primary text-on-primary"><Icon name="check" size={13} /></span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function SearchOverlay({ onClose }: { onClose: () => void }) {
  const { locale, dict } = useShop();
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div role="dialog" aria-modal="true" aria-label={dict.nav.search} className="fixed inset-0 z-[60] bg-charcoal/50 backdrop-blur-sm animate-fade" onClick={onClose}>
      <div className="bg-surface text-ink shadow-lift" onClick={(e) => e.stopPropagation()}>
        <form action={lp(locale, "/search")} className="container-lm flex h-20 items-center gap-3" role="search">
          <div className="relative flex-1">
            <label htmlFor="site-search" className="sr-only">{dict.nav.search}</label>
            <Icon name="search" size={18} className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-muted" />
            <input ref={ref} id="site-search" name="q" type="search" required minLength={2} maxLength={80} placeholder={dict.catalog.searchPlaceholder} className="h-12 w-full rounded-full border border-ink bg-surface ps-11 pe-4 text-base focus:outline-none" />
          </div>
          <button type="button" className="btn-icon -me-2" aria-label={dict.nav.close} onClick={onClose}><Icon name="close" /></button>
        </form>
      </div>
    </div>
  );
}

function MobileMenu({ items, currencies, signedIn, onClose, brandName }: { items: NavItem[]; currencies: { code: string; name: string }[]; signedIn: boolean; onClose: () => void; brandName: string }) {
  const { locale, dict } = useShop();
  const [open, setOpen] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => closeRef.current?.focus(), []);
  return (
    <div role="dialog" aria-modal="true" aria-label={dict.nav.menu} className="fixed inset-0 z-[60] xl:hidden">
      <div className="absolute inset-0 bg-night/50 backdrop-blur-sm animate-fade" onClick={onClose} />
      <div className="absolute inset-y-0 start-0 flex w-[min(88vw,400px)] flex-col bg-surface text-ink shadow-drawer animate-[rise_.4s_var(--ease-luxe)_both]">
        <div className="bg-night-glow flex h-16 items-center justify-between px-4 text-white">
          <span className="brandmark text-xl" dir="ltr">{titleCase(brandName)}</span>
          <button ref={closeRef} type="button" className="btn-icon -me-2.5 hover:bg-white/10" aria-label={dict.nav.close} onClick={onClose}><Icon name="close" /></button>
        </div>
        <nav aria-label="Mobile" className="flex-1 overflow-y-auto px-4 py-3">
          <ul className="menu-stagger">
            {items.map((item) => (
              <li key={item.href}>
                {item.mega ? (
                  <>
                    <button type="button" className="flex w-full items-center justify-between rounded-xl px-3 py-3.5 text-[1.0625rem] font-semibold hover:bg-tint hover:text-primary-ink" aria-expanded={open === item.mega.slug} onClick={() => setOpen(open === item.mega!.slug ? null : item.mega!.slug)}>
                      {item.label}<Icon name="chevronDown" size={18} className={`transition-transform ${open === item.mega.slug ? "rotate-180" : ""}`} />
                    </button>
                    {open === item.mega.slug && (
                      <ul className="menu-stagger mb-2 ms-3 border-s-2 border-tint-deep ps-3">
                        <li><Link href={item.href} className="block rounded-lg px-3 py-2.5 text-[0.9375rem] font-semibold">{dict.nav.viewAll}</Link></li>
                        {item.mega.children.map((c) => <li key={c.slug}><Link href={lp(locale, `/shop/${c.slug}`)} className="block rounded-lg px-3 py-2.5 text-[0.9375rem] text-muted hover:bg-sand hover:text-ink">{c.name}</Link></li>)}
                      </ul>
                    )}
                  </>
                ) : (
                  <Link href={item.href} className="flex items-center rounded-xl px-3 py-3.5 text-[1.0625rem] font-semibold hover:bg-tint hover:text-primary-ink">{item.label}</Link>
                )}
              </li>
            ))}
          </ul>
          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <Link href={lp(locale, signedIn ? "/account" : "/account/login")} className="btn-outline btn-sm"><Icon name="user" size={16} />{dict.nav.account}</Link>
            <Link href={lp(locale, "/wishlist")} className="btn-outline btn-sm"><Icon name="heart" size={16} />{dict.nav.wishlist}</Link>
          </div>
        </nav>
        <div className="border-t border-line bg-tint px-5 py-4"><LocaleCurrency currencies={currencies} placement="up" /></div>
      </div>
    </div>
  );
}
