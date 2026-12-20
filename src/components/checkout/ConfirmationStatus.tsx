"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { orderStatusAction, retryPaymentAction } from "@/app/actions/order-status";
import { live } from "@/lib/live-action";
import { useShop } from "@/components/layout/ShopProvider";

export function ConfirmationStatus({ number, token, status }: { number: string; token?: string; status: string }) {
  const { dict } = useShop();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<{ action: string; fields: Record<string, string> } | null>(null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (status !== "PENDING_PAYMENT") return;
    let n = 0;
    const id = setInterval(async () => {
      n++;
      const s = await live("orderStatusAction", orderStatusAction)(number, token).catch(() => null);
      if ((s && s !== "PENDING_PAYMENT") || n > 40) { clearInterval(id); router.refresh(); }
    }, 3000);
    return () => clearInterval(id);
  }, [status, number, token, router]);
  useEffect(() => { if (form) ref.current?.submit(); }, [form]);
  if (status !== "PAYMENT_FAILED" && status !== "PENDING_PAYMENT") return null;
  return (
    <>
      <button type="button" className={status === "PAYMENT_FAILED" ? "btn-primary mt-6" : "mt-4 text-sm link"} disabled={busy} onClick={async () => {
        setBusy(true);
        const r = await live("retryPaymentAction", retryPaymentAction)(number, token).catch(() => null);
        if (!r) { setBusy(false); return; }
        if (r.kind === "redirect") window.location.href = r.url; else setForm(r);
      }}>{busy ? dict.common.loading : dict.checkout.retryPayment}</button>
      {form && <form ref={ref} method="POST" action={form.action} className="hidden">{Object.entries(form.fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}</form>}
    </>
  );
}
