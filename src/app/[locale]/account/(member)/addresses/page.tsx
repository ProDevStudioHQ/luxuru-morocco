import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { requireUser } from "@/lib/auth/session";
import { countryName } from "@/lib/countries";
import { deleteAddressAction } from "@/app/actions/auth";
import { AddressForm } from "@/components/account/Forms";

export default async function AddressesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale = raw as Locale;
  const user = await requireUser(locale);
  const d = await getDictionary(locale);
  const a = d.account;
  const list = await db.address.findMany({ where: { userId: user.id }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] });
  return (
    <section className="space-y-8">
      <h2 className="h3">{a.addresses}</h2>
      {list.length > 0 && (
        <ul className="grid gap-4 md:grid-cols-2">
          {list.map((x) => (
            <li key={x.id} className="card p-6 text-sm">
              <div className="flex items-start justify-between gap-3">
                <address className="not-italic leading-relaxed">{x.firstName} {x.lastName}<br />{x.line1}{x.line2 ? <><br />{x.line2}</> : null}<br />{[x.postalCode, x.city, x.region].filter(Boolean).join(" ")}<br />{countryName(x.country, locale)}{x.phone && <><br /><span dir="ltr">{x.phone}</span></>}</address>
                {x.isDefault && <span className="badge">{a.defaultAddress}</span>}
              </div>
              <details className="mt-4">
                <summary className="link cursor-pointer text-sm">{d.common.edit}</summary>
                <div className="mt-4"><AddressForm address={x} /></div>
              </details>
              <form action={deleteAddressAction} className="mt-3">
                <input type="hidden" name="locale" value={locale} /><input type="hidden" name="id" value={x.id} />
                <button className="text-xs text-danger underline-offset-4 hover:underline">{d.common.delete}</button>
              </form>
            </li>
          ))}
        </ul>
      )}
      <details className="card p-6" open={list.length === 0}>
        <summary className="cursor-pointer font-serif text-xl">{a.addAddress}</summary>
        <div className="mt-6"><AddressForm /></div>
      </details>
    </section>
  );
}
