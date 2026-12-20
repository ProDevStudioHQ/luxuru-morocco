"use client";

import Link from "next/link";
import { useFormAction } from "@/components/ui/useFormAction";
import { forgotPasswordAction, loginAction, registerAction, resetPasswordAction, requestReturnAction, saveAddressAction, updateProfileAction } from "@/app/actions/auth";
import type { FormState } from "@/app/actions/forms";
import { useShop } from "@/components/layout/ShopProvider";
import { lp } from "@/lib/i18n/config";

function Field({ name, label, type = "text", error, ...rest }: { name: string; label: string; type?: string; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <input name={name} type={type} className="input" aria-invalid={!!error} {...rest} />
      {error && <p className="field-error">{error}</p>}
    </label>
  );
}
const Msg = ({ s }: { s: FormState }) => (s.message ? <p className={s.ok ? "notice-ok" : "notice-error"} role={s.ok ? "status" : "alert"}>{s.message}</p> : null);

export function LoginForm({ next }: { next?: string }) {
  const { dict, locale } = useShop();
  const [s, action, pending] = useFormAction<FormState>("loginAction", loginAction, {});
  return (
    <form {...action} className="grid gap-5">
      <input type="hidden" name="locale" value={locale} />
      {next && <input type="hidden" name="next" value={next} />}
      <Msg s={s} />
      <Field name="email" type="email" label={dict.common.email} autoComplete="email" required />
      <Field name="password" type="password" label={dict.account.password} autoComplete="current-password" required />
      <Link href={lp(locale, "/account/forgot-password")} className="justify-self-start text-sm link">{dict.account.forgot}</Link>
      <button className="btn-primary" disabled={pending}>{pending ? dict.common.loading : dict.account.login}</button>
    </form>
  );
}

export function RegisterForm({ next }: { next?: string }) {
  const { dict, locale } = useShop();
  const [s, action, pending] = useFormAction<FormState>("registerAction", registerAction, {});
  const e = s.errors ?? {};
  return (
    <form {...action} className="grid gap-5 sm:grid-cols-2">
      <input type="hidden" name="locale" value={locale} />
      {next && <input type="hidden" name="next" value={next} />}
      <div aria-hidden className="sr-only"><input name="website" tabIndex={-1} autoComplete="off" /></div>
      <div className="sm:col-span-2"><Msg s={s} /></div>
      <Field name="firstName" label={dict.checkout.firstName} autoComplete="given-name" required error={e.firstName} />
      <Field name="lastName" label={dict.checkout.lastName} autoComplete="family-name" error={e.lastName} />
      <div className="sm:col-span-2"><Field name="email" type="email" label={dict.common.email} autoComplete="email" required error={e.email} /></div>
      <Field name="password" type="password" label={dict.account.password} autoComplete="new-password" minLength={10} required error={e.password} aria-describedby="pw-help" />
      <Field name="confirm" type="password" label={dict.account.confirmPassword} autoComplete="new-password" required error={e.confirm} />
      <p id="pw-help" className="help sm:col-span-2 -mt-3">{dict.account.passwordRules}</p>
      <label className="flex items-start gap-3 text-sm sm:col-span-2"><input type="checkbox" name="marketing" className="checkbox mt-0.5" />{dict.checkout.marketing}</label>
      <button className="btn-primary sm:col-span-2" disabled={pending}>{pending ? dict.common.loading : dict.account.register}</button>
    </form>
  );
}

export function ForgotForm() {
  const { dict, locale } = useShop();
  const [s, action, pending] = useFormAction<FormState>("forgotPasswordAction", forgotPasswordAction, {});
  if (s.ok) return <Msg s={s} />;
  return (
    <form {...action} className="grid gap-5">
      <input type="hidden" name="locale" value={locale} />
      <Msg s={s} />
      <Field name="email" type="email" label={dict.common.email} autoComplete="email" required />
      <button className="btn-primary" disabled={pending}>{pending ? dict.common.loading : dict.common.submit}</button>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const { dict, locale } = useShop();
  const [s, action, pending] = useFormAction<FormState>("resetPasswordAction", resetPasswordAction, {});
  if (s.ok) return <div className="grid gap-5"><Msg s={s} /><Link href={lp(locale, "/account/login")} className="btn-primary">{dict.account.login}</Link></div>;
  return (
    <form {...action} className="grid gap-5">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="token" value={token} />
      <Msg s={s} />
      <Field name="password" type="password" label={dict.account.newPassword} autoComplete="new-password" minLength={10} required error={s.errors?.password} />
      <Field name="confirm" type="password" label={dict.account.confirmPassword} autoComplete="new-password" required error={s.errors?.confirm} />
      <button className="btn-primary" disabled={pending}>{pending ? dict.common.loading : dict.common.save}</button>
    </form>
  );
}

export function ProfileForm({ user }: { user: { firstName: string; lastName: string; phone: string; email: string; marketingConsent: boolean } }) {
  const { dict, locale } = useShop();
  const [s, action, pending] = useFormAction<FormState>("updateProfileAction", updateProfileAction, {});
  return (
    <form {...action} className="grid max-w-xl gap-5 sm:grid-cols-2">
      <input type="hidden" name="locale" value={locale} />
      <div className="sm:col-span-2"><Msg s={s} /></div>
      <Field name="firstName" label={dict.checkout.firstName} defaultValue={user.firstName} required />
      <Field name="lastName" label={dict.checkout.lastName} defaultValue={user.lastName} />
      <div className="sm:col-span-2"><Field name="email" label={dict.common.email} defaultValue={user.email} disabled /></div>
      <div className="sm:col-span-2"><Field name="phone" type="tel" label={dict.checkout.phone} defaultValue={user.phone} dir="ltr" /></div>
      <label className="flex items-start gap-3 text-sm sm:col-span-2"><input type="checkbox" name="marketing" defaultChecked={user.marketingConsent} className="checkbox mt-0.5" />{dict.checkout.marketing}</label>
      <fieldset className="grid gap-5 border-t border-line pt-6 sm:col-span-2 sm:grid-cols-2">
        <legend className="eyebrow mb-2">{dict.account.newPassword}</legend>
        <Field name="currentPassword" type="password" label={dict.account.password} autoComplete="current-password" />
        <Field name="newPassword" type="password" label={dict.account.newPassword} autoComplete="new-password" minLength={10} />
      </fieldset>
      <button className="btn-primary sm:col-span-2 sm:justify-self-start" disabled={pending}>{pending ? dict.common.loading : dict.common.save}</button>
    </form>
  );
}

type Addr = { id?: string; firstName?: string; lastName?: string; company?: string | null; line1?: string; line2?: string | null; city?: string; region?: string | null; postalCode?: string | null; country?: string; phone?: string | null; isDefault?: boolean };
export function AddressForm({ address = {} }: { address?: Addr }) {
  const { dict, locale } = useShop();
  const [s, action, pending] = useFormAction<FormState>("saveAddressAction", saveAddressAction, {});
  const { countries, countryName } = useShop();
  const e = s.errors ?? {};
  const c = dict.checkout;
  return (
    <form {...action} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="locale" value={locale} />
      {address.id && <input type="hidden" name="id" value={address.id} />}
      <div className="sm:col-span-2"><Msg s={s} /></div>
      <Field name="firstName" label={c.firstName} defaultValue={address.firstName} required error={e.firstName} />
      <Field name="lastName" label={c.lastName} defaultValue={address.lastName} required error={e.lastName} />
      <div className="sm:col-span-2"><Field name="company" label={c.company} defaultValue={address.company ?? ""} /></div>
      <div className="sm:col-span-2"><Field name="line1" label={c.address1} defaultValue={address.line1} required error={e.line1} /></div>
      <div className="sm:col-span-2"><Field name="line2" label={c.address2} defaultValue={address.line2 ?? ""} /></div>
      <Field name="city" label={c.city} defaultValue={address.city} required error={e.city} />
      <Field name="region" label={c.region} defaultValue={address.region ?? ""} error={e.region} />
      <Field name="postalCode" label={c.postalCode} defaultValue={address.postalCode ?? ""} error={e.postalCode} dir="ltr" />
      <label className="block"><span className="label">{c.country}</span>
        <select name="country" className="input" defaultValue={address.country ?? ""} required aria-invalid={!!e.country}><option value="">—</option>{countries.map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}</select>
      </label>
      <div className="sm:col-span-2"><Field name="phone" type="tel" label={c.phone} defaultValue={address.phone ?? ""} error={e.phone} dir="ltr" placeholder="+212 6 00 00 00 00" /></div>
      <label className="flex items-center gap-3 text-sm sm:col-span-2"><input type="checkbox" name="isDefault" defaultChecked={address.isDefault} className="checkbox" />{dict.account.makeDefault}</label>
      <button className="btn-primary sm:col-span-2 sm:justify-self-start" disabled={pending}>{pending ? dict.common.loading : dict.common.save}</button>
    </form>
  );
}

export function ReturnForm({ orderId, items }: { orderId: string; items: { id: string; name: string; quantity: number }[] }) {
  const { dict, locale } = useShop();
  const [s, action, pending] = useFormAction<FormState>("requestReturnAction", requestReturnAction, {});
  if (s.ok) return <Msg s={s} />;
  return (
    <form {...action} className="grid gap-4">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="orderId" value={orderId} />
      <Msg s={s} />
      <fieldset className="space-y-2">{items.map((i) => <label key={i.id} className="flex items-center gap-3 text-sm"><input type="checkbox" name="items" value={i.id} className="checkbox" />{i.name} × {i.quantity}</label>)}</fieldset>
      <label><span className="label">{dict.account.returnReason}</span><textarea name="reason" required minLength={5} className="input min-h-24" /></label>
      <button className="btn-outline justify-self-start" disabled={pending}>{pending ? dict.common.loading : dict.account.returns}</button>
    </form>
  );
}
