import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { getSetting, tr, whatsappNumber } from "@/lib/services/settings";
import { alternates } from "@/lib/seo";
import { ContactForm } from "@/components/layout/ContactForm";
import { Icon } from "@/components/ui/Icon";
import { socialLinks } from "@/lib/social";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return { title: (await getDictionary(locale)).contact.title, alternates: alternates(locale, "/contact") };
}

export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale = raw as Locale;
  const [d, contact, brand, wa, social] = await Promise.all([getDictionary(locale), getSetting("contact"), getSetting("brand"), whatsappNumber(), getSetting("social")]);
  const socials = socialLinks(social);
  const hours = tr(contact.hours, locale);
  const address = contact.address || brand.address;
  return (
    <div className="container-lm grid gap-16 py-16 sm:py-24 lg:grid-cols-12">
      <div className="lg:col-span-5">
        <h1 className="h1">{d.contact.title}</h1>
        <p className="mt-5 max-w-md text-[1.0625rem] leading-relaxed text-muted">{d.contact.intro}</p>
        <dl className="mt-12 space-y-7 text-sm">
          <div className="flex gap-4"><Icon name="mail" className="mt-0.5 shrink-0 text-accent" /><div><dt className="eyebrow">{d.contact.emailUs}</dt><dd className="mt-1">{contact.email ? <a href={`mailto:${contact.email}`} className="link">{contact.email}</a> : <span className="text-muted">{d.contact.notConfigured}</span>}</dd></div></div>
          <div className="flex gap-4"><Icon name="whatsapp" className="mt-0.5 shrink-0 text-primary-ink" /><div><dt className="eyebrow">{d.contact.whatsapp}</dt><dd className="mt-1">{wa ? <a href={`https://wa.me/${wa}?text=${encodeURIComponent(d.whatsapp.greeting)}`} target="_blank" rel="noopener noreferrer" className="link" dir="ltr">+{wa}</a> : <span className="text-muted">{d.contact.notConfigured}</span>}</dd></div></div>
          {contact.phone && <div className="flex gap-4"><Icon name="phone" className="mt-0.5 shrink-0 text-accent" /><div><dt className="eyebrow">{d.common.phone}</dt><dd className="mt-1" dir="ltr"><a href={`tel:${contact.phone.replace(/\s/g, "")}`} className="link">{contact.phone}</a></dd></div></div>}
          <div className="flex gap-4"><Icon name="clock" className="mt-0.5 shrink-0 text-accent" /><div><dt className="eyebrow">{d.contact.hours}</dt><dd className="mt-1 whitespace-pre-line">{hours || <span className="text-muted">{d.contact.notConfigured}</span>}</dd></div></div>
          {address && <div className="flex gap-4"><Icon name="pin" className="mt-0.5 shrink-0 text-accent" /><div><dt className="eyebrow">{d.contact.address}</dt><dd className="mt-1 whitespace-pre-line">{brand.legalName && <>{brand.legalName}<br /></>}{address}</dd></div></div>}
        </dl>
        {socials.length > 0 && (
          <ul className="mt-9 flex flex-wrap gap-2" aria-label={d.footer.social}>
            {socials.map((s) => <li key={s.name}><a href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label} className="btn-icon border border-line bg-surface hover:border-primary hover:text-primary-ink"><Icon name={s.name} size={18} /></a></li>)}
          </ul>
        )}
      </div>
      <div className="lg:col-span-7"><div className="card p-6 sm:p-10"><ContactForm /></div></div>
    </div>
  );
}
