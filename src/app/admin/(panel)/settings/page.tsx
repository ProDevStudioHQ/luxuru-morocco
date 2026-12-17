import { env } from "@/lib/env";
import { getSetting } from "@/lib/services/settings";
import { emailStatus } from "@/lib/services/email";
import { Area, Check, Field, Flash, LField, PageHeader, Pill, Section, one, type SP } from "@/components/admin/ui";
import { Submit } from "@/components/admin/client";
import { saveSettings } from "../../_actions/cms";

export const metadata = { title: "Settings" };

export default async function Settings({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const [brand, contact, social, ann, store, about] = await Promise.all([getSetting("brand"), getSetting("contact"), getSetting("social"), getSetting("announcement"), getSetting("store"), getSetting("about")]);
  const email = emailStatus();
  const integrations: [string, boolean, string][] = [
    ["Email (transactional)", email.configured, `EMAIL_PROVIDER=${email.provider}${email.configured ? "" : " — emails are only logged, not sent"}`],
    ["Image storage", true, `STORAGE_DRIVER=${env.storage.driver}${env.storage.driver === "local" ? " (local disk; use S3-compatible storage in production)" : ""}`],
    ["Bot protection (Turnstile)", !!env.turnstileSecret, env.turnstileSecret ? "enabled" : "honeypot + rate limit only"],
    ["Scheduled jobs", !!env.cronSecret, env.cronSecret ? "CRON_SECRET set" : "CRON_SECRET missing — cron endpoints are disabled"],
    ["Admin notifications", !!env.adminNotifyEmail, env.adminNotifyEmail ? "enabled" : "ADMIN_NOTIFY_EMAIL not set"],
  ];
  return (
    <>
      <PageHeader title="Settings" intro="Brand, company and contact details are shown across the store, emails and legal pages. Leave a field empty rather than entering information that is not yet confirmed." />
      <Flash sp={{ ok: one(sp.ok), err: one(sp.err) }} />
      <form action={saveSettings} className="space-y-6">
        <Section title="Brand">
          <div className="grid gap-4">
            <div className="grid gap-4 md:grid-cols-3">
              <Field label="Brand name" name="brand.name" defaultValue={brand.name} required />
              <Field label="Logo URL" name="brand.logoUrl" defaultValue={brand.logoUrl ?? ""} help="Empty = typographic wordmark" />
              <label><span className="label">…or upload logo</span><input type="file" name="brand.logoFile" accept="image/png,image/webp,image/avif,image/jpeg" className="input" /></label>
            </div>
            <LField label="Tagline" name="brand.tagline" value={brand.tagline} />
            <LField label="Short description (footer, SEO)" name="brand.description" value={brand.description} area />
          </div>
        </Section>
        <Section title="Company (legal)">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Legal company name" name="brand.legalName" defaultValue={brand.legalName} />
            <Field label="Registration (RC / ICE)" name="brand.registration" defaultValue={brand.registration} />
            <Field label="Tax ID (IF / VAT)" name="brand.taxId" defaultValue={brand.taxId} />
            <Area label="Registered address" name="brand.address" defaultValue={brand.address} />
          </div>
        </Section>
        <Section title="Contact & support">
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Support email" name="contact.email" type="email" defaultValue={contact.email} />
            <Field label="Phone" name="contact.phone" defaultValue={contact.phone} />
            <Field label="WhatsApp number (international format)" name="contact.whatsapp" defaultValue={contact.whatsapp} help={`Fallback: WHATSAPP_BUSINESS_NUMBER ${env.whatsappNumber ? "set" : "not set"}`} />
            <Area label="Showroom / postal address" name="contact.address" defaultValue={contact.address} className="md:col-span-3" />
          </div>
          <div className="mt-4"><LField label="Support hours" name="contact.hours" value={contact.hours} /></div>
        </Section>
        <Section title="Social links">
          <div className="grid gap-4 md:grid-cols-3">
            {(["instagram", "facebook", "pinterest", "tiktok", "youtube"] as const).map((k) => <Field key={k} label={k[0].toUpperCase() + k.slice(1)} name={`social.${k}`} type="url" defaultValue={social[k]} placeholder="https://" />)}
          </div>
        </Section>
        <Section title="Announcement bar">
          <div className="grid gap-4"><Check label="Show announcement bar" name="announcement.enabled" defaultChecked={ann.enabled} /><LField label="Message" name="announcement.text" value={ann.text} /><Field label="Link (optional)" name="announcement.href" defaultValue={ann.href} /></div>
        </Section>
        <Section title="Store">
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Default display currency" name="store.defaultDisplayCurrency" defaultValue={store.defaultDisplayCurrency} maxLength={3} />
            <Field label="Low-stock threshold" name="store.lowStockThreshold" type="number" defaultValue={store.lowStockThreshold} />
            <Field label="Returns window (days)" name="store.returnsWindowDays" type="number" defaultValue={store.returnsWindowDays ?? ""} help="Empty = not stated" />
            <Field label="Abandoned-cart reminder after (hours)" name="store.abandonedCartHours" type="number" defaultValue={store.abandonedCartHours} />
            <div className="pt-6"><Check label="Analytics enabled (only with visitor consent)" name="store.analyticsEnabled" defaultChecked={store.analyticsEnabled} /></div>
          </div>
        </Section>
        <Section title="About page images">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Hero image URL" name="about.heroImageUrl" defaultValue={about.heroImageUrl} />
            <label><span className="label">…or upload</span><input type="file" name="about.heroFile" accept="image/jpeg,image/png,image/webp,image/avif" className="input" /></label>
            <Area label="Section images (one URL per line, in section order)" name="about.sectionImages" defaultValue={about.sectionImages.join("\n")} className="md:col-span-2" help="The About text itself is edited in Content → page “about”." />
          </div>
        </Section>
        <div className="sticky bottom-4 flex justify-end"><Submit className="btn-primary">Save settings</Submit></div>
      </form>
      <Section title="Integrations (environment)" className="mt-8">
        <ul className="space-y-2 text-sm">{integrations.map(([l, ok, d]) => <li key={l} className="flex flex-wrap items-center gap-3"><Pill tone={ok ? "ok" : "warn"}>{ok ? "OK" : "Check"}</Pill><strong className="font-medium">{l}</strong><span className="text-muted">{d}</span></li>)}</ul>
        <p className="mt-4 text-xs text-muted">Secrets are configured as server environment variables (see .env.example) and are never displayed or stored here.</p>
      </Section>
    </>
  );
}
