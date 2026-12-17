import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { formatMoney } from "@/lib/money";
import { getCurrentUser } from "@/lib/auth/session";
import { CONFIRMED } from "@/lib/admin/metrics";
import { Flash, PageHeader, Pager, Pill, Table, Td, one, type SP } from "@/components/admin/ui";
import { Submit } from "@/components/admin/client";
import { setRole } from "../../_actions/customers";

export const metadata = { title: "Customers" };
const PER = 40;

export default async function Customers({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const q = one(sp.q).trim().slice(0, 80);
  const tab = one(sp.tab) || "accounts";
  const page = Math.max(1, Number(one(sp.page)) || 1);
  const me = await getCurrentUser();
  const where: Prisma.UserWhereInput = q ? { OR: [{ email: { contains: q, mode: "insensitive" } }, { firstName: { contains: q, mode: "insensitive" } }, { lastName: { contains: q, mode: "insensitive" } }] } : {};
  const [users, total, subscribers] = await Promise.all([
    db.user.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PER, take: PER, include: { _count: { select: { orders: true } } } }),
    db.user.count({ where }),
    tab === "newsletter" ? db.newsletterSubscriber.findMany({ orderBy: { createdAt: "desc" }, take: 500 }) : Promise.resolve([]),
  ]);
  const spend = await db.order.groupBy({ by: ["userId"], where: { userId: { in: users.map((u) => u.id) }, status: { in: CONFIRMED } }, _sum: { total: true } });
  const guests = tab === "guests" ? await db.order.groupBy({ by: ["email"], where: { userId: null, status: { in: CONFIRMED } }, _count: true, _sum: { total: true }, orderBy: { _sum: { total: "desc" } }, take: 200 }) : [];

  return (
    <>
      <PageHeader title="Customers" intro="Personal data is visible to staff only. Export or delete on request under applicable privacy law." />
      <Flash sp={{ ok: one(sp.ok), err: one(sp.err) }} />
      <nav className="mb-6 flex gap-2 border-b border-line" aria-label="Customer views">
        {[["accounts", "Accounts"], ["guests", "Guest buyers"], ["newsletter", "Newsletter"]].map(([k, l]) => <Link key={k} href={`/admin/customers?tab=${k}`} aria-current={tab === k ? "page" : undefined} className={`-mb-px border-b-2 px-4 py-2.5 text-sm ${tab === k ? "border-accent" : "border-transparent text-muted"}`}>{l}</Link>)}
      </nav>
      {tab === "accounts" && <>
        <form className="mb-5 flex gap-3" role="search"><input name="q" defaultValue={q} placeholder="Email or name" className="input max-w-xs" aria-label="Search customers" /><button className="btn-outline btn-sm">Search</button></form>
        <Table head={["Customer", "Joined", "Orders", "Confirmed spend", "Marketing", "Role"]} empty={!users.length}>
          {users.map((u) => (
            <tr key={u.id}>
              <Td><p className="font-medium">{[u.firstName, u.lastName].filter(Boolean).join(" ") || "—"}</p><Link className="text-xs text-muted hover:underline" href={`/admin/orders?q=${encodeURIComponent(u.email)}`}>{u.email}</Link></Td>
              <Td>{u.createdAt.toISOString().slice(0, 10)}</Td>
              <Td>{u._count.orders}</Td>
              <Td>{formatMoney(spend.find((s) => s.userId === u.id)?._sum.total ?? 0, env.baseCurrency)}</Td>
              <Td>{u.marketingConsent ? <Pill tone="ok">Opted in</Pill> : <Pill>No</Pill>}</Td>
              <Td>
                {me?.role === "ADMIN" && me.id !== u.id ? (
                  <form action={setRole} className="flex gap-2"><input type="hidden" name="id" value={u.id} />
                    <select name="role" defaultValue={u.role} className="input py-1 text-xs" aria-label="Role"><option>CUSTOMER</option><option>STAFF</option><option>ADMIN</option></select>
                    <Submit className="btn-outline btn-sm" confirm="Change this user's role?">Set</Submit></form>
                ) : <Pill>{u.role}</Pill>}
              </Td>
            </tr>
          ))}
        </Table>
        <Pager page={page} pages={Math.ceil(total / PER)} href={(p) => `/admin/customers?q=${encodeURIComponent(q)}&page=${p}`} />
      </>}
      {tab === "guests" && (
        <Table head={["Email", "Paid orders", "Confirmed spend"]} empty={!guests.length}>
          {guests.map((g) => <tr key={g.email}><Td><Link className="hover:underline" href={`/admin/orders?q=${encodeURIComponent(g.email)}`}>{g.email}</Link></Td><Td>{g._count}</Td><Td>{formatMoney(g._sum.total ?? 0, env.baseCurrency)}</Td></tr>)}
        </Table>
      )}
      {tab === "newsletter" && (
        <Table head={["Email", "Status", "Language", "Consent recorded", "Confirmed"]} empty={!subscribers.length}>
          {subscribers.map((s) => <tr key={s.id}><Td>{s.email}</Td><Td><Pill tone={s.status === "CONFIRMED" ? "ok" : s.status === "UNSUBSCRIBED" ? "bad" : "neutral"}>{s.status}</Pill></Td><Td>{s.locale}</Td><Td>{s.consentAt.toISOString().slice(0, 16).replace("T", " ")}</Td><Td>{s.confirmedAt?.toISOString().slice(0, 10) ?? "—"}</Td></tr>)}
        </Table>
      )}
    </>
  );
}
