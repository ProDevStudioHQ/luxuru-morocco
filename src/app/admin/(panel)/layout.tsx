import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/session";
import { getSetting } from "@/lib/services/settings";
import { adminLogoutAction } from "../_actions/session";
import { Sidebar } from "./Sidebar";

export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaff();
  const [brand, toShip, reviews, messages, quotes, trade] = await Promise.all([
    getSetting("brand"),
    db.order.count({ where: { status: { in: ["PAID", "PROCESSING"] } } }),
    db.review.count({ where: { status: "PENDING" } }),
    db.contactMessage.count({ where: { status: "NEW" } }),
    db.quoteRequest.count({ where: { status: "NEW" } }),
    db.tradeAccount.count({ where: { status: "PENDING" } }),
  ]);
  return (
    <div className="lg:flex">
      <Sidebar brand={brand.name} badges={{ "/admin/orders": toShip + quotes, "/admin/reviews": reviews, "/admin/content": messages, "/admin/trade": trade }} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-end gap-4 border-b border-line bg-white px-5 py-3 text-sm sm:px-8">
          <Link href="/" className="link-quiet" target="_blank">View store ↗</Link>
          <span className="text-muted">{user.email} · {user.role}</span>
          <form action={adminLogoutAction}><button className="link-quiet min-h-10">Sign out</button></form>
        </div>
        <main className="px-5 py-8 sm:px-8 lg:py-10">{children}</main>
      </div>
    </div>
  );
}
