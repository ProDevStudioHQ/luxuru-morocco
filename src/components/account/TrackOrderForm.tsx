"use client";

import { useFormAction } from "@/components/ui/useFormAction";
import { requestLookupCode, verifyLookupCode, type TrackState } from "@/app/actions/track";
import { useShop } from "@/components/layout/ShopProvider";

export function TrackOrderForm({ defaultNumber }: { defaultNumber?: string }) {
  const { dict, locale } = useShop();
  const [req, requestAction, p1] = useFormAction<TrackState>("requestLookupCode", requestLookupCode, { step: "request" });
  const [ver, verifyAction, p2] = useFormAction<TrackState>("verifyLookupCode", verifyLookupCode, { step: "verify" });
  if (req.step === "verify") {
    return (
      <form {...verifyAction} className="grid gap-5">
        <p className="notice" role="status">{req.message}</p>
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="number" value={req.number} />
        <label><span className="label">{dict.account.code}</span><input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required className="input tracking-[0.4em]" /></label>
        {ver.error && <p className="field-error" role="alert">{ver.error}</p>}
        <button className="btn-primary" disabled={p2}>{p2 ? dict.common.loading : dict.account.verify}</button>
      </form>
    );
  }
  return (
    <form {...requestAction} className="grid gap-5">
      <input type="hidden" name="locale" value={locale} />
      <label><span className="label">{dict.account.order}</span><input name="number" required defaultValue={defaultNumber} placeholder="LM-000000-XXXXX" className="input uppercase" autoComplete="off" /></label>
      <label><span className="label">{dict.common.email}</span><input name="email" type="email" required className="input" autoComplete="email" /></label>
      {req.error && <p className="field-error" role="alert">{req.error}</p>}
      <button className="btn-primary" disabled={p1}>{p1 ? dict.common.loading : dict.account.sendCode}</button>
    </form>
  );
}
