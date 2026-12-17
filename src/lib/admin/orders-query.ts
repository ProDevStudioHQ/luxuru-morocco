import type { OrderStatus, Prisma } from "@prisma/client";

export const ORDER_STATUSES: OrderStatus[] = ["PENDING_PAYMENT", "AWAITING_TRANSFER", "PAID", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED", "PAYMENT_FAILED", "REFUNDED", "PARTIALLY_REFUNDED"];

export function orderWhere(p: { q?: string; status?: string; country?: string; from?: string; to?: string }): Prisma.OrderWhereInput {
  const q = (p.q ?? "").trim().slice(0, 80);
  const country = (p.country ?? "").toUpperCase();
  const from = p.from && /^\d{4}-\d{2}-\d{2}$/.test(p.from) ? new Date(p.from) : undefined;
  const to = p.to && /^\d{4}-\d{2}-\d{2}$/.test(p.to) ? new Date(new Date(p.to).getTime() + 864e5) : undefined;
  return {
    ...(q ? { OR: [{ number: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }] } : {}),
    ...(ORDER_STATUSES.includes(p.status as OrderStatus) ? { status: p.status as OrderStatus } : {}),
    ...(/^[A-Z]{2}$/.test(country) ? { shippingCountry: country } : {}),
    ...(from || to ? { createdAt: { ...(from && { gte: from }), ...(to && { lt: to }) } } : {}),
  };
}
