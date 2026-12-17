import type { Coupon, Discount } from "@prisma/client";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { decimalsFor, formatMoney, toMajorString } from "@/lib/money";
import { Check, Field, Flash, PageHeader, Pill, Section, Select, one, type SP } from "@/components/admin/ui";
import { Submit } from "@/components/admin/client";
import { deleteDiscount, saveDiscount, toggleCoupon } from "../../_actions/commerce";

export const metadata = { title: "Discounts" };
const d = decimalsFor(env.baseCurrency);
const day = (x: Date | null) => (x ? x.toISOString().slice(0, 10) : "");

function DiscountForm({ x }: { x?: Discount & { coupons: Coupon[] } }) {
  return (
    <form action={saveDiscount} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {x && <input type="hidden" name="id" value={x.id} />}
      <Field label="Internal name" name="name" defaultValue={x?.name ?? ""} required />
      <Select label="Type" name="type" defaultValue={x?.type ?? "PERCENT"} options={[["PERCENT", "Percentage"], ["FIXED", "Fixed amount"], ["FREE_SHIPPING", "Free shipping"]]} />
      <Field label="Percent (1–100)" name="percent" type="number" min={1} max={100} defaultValue={x?.type === "PERCENT" ? x.value : ""} />
      <Field label={`Amount (${env.baseCurrency})`} name="amount" inputMode="decimal" defaultValue={x?.type === "FIXED" ? toMajorString(x.value, d) : ""} />
      <Field label={`Minimum subtotal (${env.baseCurrency})`} name="minSubtotal" inputMode="decimal" defaultValue={x?.minSubtotal ? toMajorString(x.minSubtotal, d) : ""} />
      <Field label="Starts" name="startsAt" type="date" defaultValue={day(x?.startsAt ?? null)} />
      <Field label="Ends" name="endsAt" type="date" defaultValue={day(x?.endsAt ?? null)} />
      <Field label="Total usage limit" name="usageLimit" type="number" min={1} defaultValue={x?.usageLimit ?? ""} />
      <Field label="Add coupon codes" name="codes" placeholder="WELCOME10, ATELIER" className="sm:col-span-2" help="Comma separated; existing codes are kept" />
      <div className="pt-6"><Check label="Active" name="isActive" defaultChecked={x?.isActive ?? true} /></div>
      <div className="pt-5"><Submit className="btn-primary btn-sm">{x ? "Save" : "Create discount"}</Submit></div>
    </form>
  );
}

export default async function Discounts({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const list = await db.discount.findMany({ orderBy: { createdAt: "desc" }, include: { coupons: { orderBy: { code: "asc" } } } });
  const label = (x: Discount) => (x.type === "PERCENT" ? `${x.value}%` : x.type === "FIXED" ? formatMoney(x.value, env.baseCurrency) : "Free shipping");
  return (
    <>
      <PageHeader title="Discounts" intro="Coupons are validated on the server at every cart update and again when the order is placed. Usage counts increase only when payment is confirmed." />
      <Flash sp={{ ok: one(sp.ok), err: one(sp.err) }} />
      <div className="space-y-4">
        {list.map((x) => (
          <Section key={x.id} title={`${x.name} — ${label(x)}`} aside={<span className="flex gap-2 text-xs text-muted">Used {x.usageCount}{x.usageLimit ? ` / ${x.usageLimit}` : ""} {!x.isActive && <Pill tone="bad">Inactive</Pill>}</span>}>
            <div className="mb-4 flex flex-wrap gap-2">
              {x.coupons.map((c) => (
                <form key={c.id} action={toggleCoupon}><input type="hidden" name="id" value={c.id} />
                  <button className={`rounded-full border px-3 py-1 text-xs ${c.isActive ? "border-primary text-primary-ink" : "border-line text-muted line-through"}`} title={c.isActive ? "Click to disable" : "Click to enable"}>{c.code} · {c.usageCount}</button>
                </form>
              ))}
            </div>
            <details><summary className="link cursor-pointer text-sm">Edit</summary><div className="mt-4"><DiscountForm x={x} /></div>
              <form action={deleteDiscount} className="mt-2"><input type="hidden" name="id" value={x.id} /><Submit className="text-xs text-danger underline" confirm="Delete discount and its codes?">Delete</Submit></form>
            </details>
          </Section>
        ))}
        <Section title="New discount"><DiscountForm /></Section>
      </div>
    </>
  );
}
