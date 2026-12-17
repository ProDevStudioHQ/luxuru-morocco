import Link from "next/link";
import { db } from "@/lib/db";
import { countryName } from "@/lib/countries";
import { Area, Flash, PageHeader, Pill, Select, one, type SP } from "@/components/admin/ui";
import { Submit } from "@/components/admin/client";
import { reviewTrade } from "../../_actions/trade";

export const metadata = { title: "Trade (B2B)" };

const STATUSES = ["PENDING", "APPROVED", "REJECTED"] as const;
const TYPE_LABEL: Record<string, string> = {
  INTERIOR_DESIGN: "Interior design", ARCHITECTURE: "Architecture", HOSPITALITY: "Hotel / hospitality", RESTAURANT: "Restaurant / café",
  OFFICE: "Office / corporate", RETAIL: "Retail / showroom", REAL_ESTATE: "Real estate / developer", OTHER: "Other",
};

/** B2B: review trade applications. Approved accounts can request project quotes (they appear under Orders → Quotes). */
export default async function TradeAdmin({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const status = (STATUSES as readonly string[]).includes(one(sp.status)) ? (one(sp.status) as (typeof STATUSES)[number]) : "PENDING";
  const [rows, counts, quotes] = await Promise.all([
    db.tradeAccount.findMany({ where: { status }, orderBy: { createdAt: "desc" }, take: 200, include: { user: { select: { email: true, firstName: true, lastName: true } } } }),
    db.tradeAccount.groupBy({ by: ["status"], _count: true }),
    db.quoteRequest.count({ where: { type: "TRADE", status: "NEW" } }),
  ]);
  const n = (s: string) => counts.find((c) => c.status === s)?._count ?? 0;
  return (
    <>
      <PageHeader title="Trade (B2B)" intro="Businesses apply from the “For professionals” page. Approve them here: approved accounts get a project-quote form on every product. Prices do not change — you agree any trade pricing in your reply to each quote." />
      <Flash sp={{ ok: one(sp.ok), err: one(sp.err) }} />
      <p className="mb-4 text-sm">New trade project quotes: <Link className="link" href="/admin/orders?tab=quotes">{quotes}</Link></p>
      <nav className="mb-6 flex gap-2 border-b border-line" aria-label="Application status">
        {STATUSES.map((s) => <Link key={s} href={`/admin/trade?status=${s}`} aria-current={status === s ? "page" : undefined} className={`-mb-px border-b-2 px-4 py-2.5 text-sm ${status === s ? "border-accent" : "border-transparent text-muted"}`}>{s.toLowerCase()} ({n(s)})</Link>)}
      </nav>
      {!rows.length && <p className="text-sm text-muted">No applications.</p>}
      <div className="space-y-4">
        {rows.map((t) => (
          <article key={t.id} className="card grid gap-6 p-5 text-sm md:grid-cols-2">
            <div className="space-y-1.5">
              <p className="flex flex-wrap items-center gap-2"><Pill tone={t.status === "APPROVED" ? "ok" : t.status === "PENDING" ? "warn" : "neutral"}>{t.status}</Pill><strong className="text-base font-medium">{t.companyName}</strong></p>
              <p><span className="text-muted">Type:</span> {TYPE_LABEL[t.businessType] ?? t.businessType} · {countryName(t.country)}</p>
              <p><span className="text-muted">Contact:</span> {[t.user.firstName, t.user.lastName].filter(Boolean).join(" ") || "—"} · <a className="link" href={`mailto:${t.user.email}`}>{t.user.email}</a>{t.phone && <> · {t.phone}</>}</p>
              {t.vatNumber && <p><span className="text-muted">VAT / registration:</span> {t.vatNumber}</p>}
              {t.website && <p><span className="text-muted">Website:</span> <a className="link" href={t.website} target="_blank" rel="noopener noreferrer nofollow">{t.website}</a></p>}
              {t.projectInfo && <p className="whitespace-pre-line rounded-sm bg-ivory p-3">{t.projectInfo}</p>}
              <p className="text-muted">Applied {t.createdAt.toISOString().slice(0, 10)}{t.reviewedAt && ` · reviewed ${t.reviewedAt.toISOString().slice(0, 10)}`}</p>
            </div>
            <form action={reviewTrade} className="grid content-start gap-3">
              <input type="hidden" name="id" value={t.id} />
              <Select label="Status" name="status" defaultValue={t.status} options={STATUSES.map((s) => [s, s] as [string, string])} />
              <Area label="Note to the applicant (shown on their trade page)" name="adminNote" defaultValue={t.adminNote ?? ""} />
              <Submit className="btn-primary btn-sm justify-self-start">Save</Submit>
            </form>
          </article>
        ))}
      </div>
    </>
  );
}
