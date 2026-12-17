"use server";

import type { ShipmentStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth/session";
import { cancelOrder, markOrderPaid } from "@/lib/services/orders";
import { createShipment, refundPayment, updateShipment } from "@/lib/services/fulfillment";
import { decimalsFor, parseMajor } from "@/lib/money";
import { AdminInputError, audit, bool, int, optStr, run, str } from "@/lib/admin/form";

const path = (id: string) => `/admin/orders/${id}`;
const SHIP_STATUSES: ShipmentStatus[] = ["PENDING", "LABEL_CREATED", "IN_TRANSIT", "OUT_FOR_DELIVERY", "DELIVERED", "EXCEPTION", "RETURNED"];

/** Bank transfers are confirmed by a person who has seen the funds on the bank statement. */
export async function confirmBankTransfer(fd: FormData) {
  const user = await requireStaff();
  const id = str(fd, "orderId", 40);
  await run(path(id), async () => {
    const ref = str(fd, "reference", 120);
    if (ref.length < 3) throw new AdminInputError("Enter the bank statement reference.");
    if (!bool(fd, "confirm")) throw new AdminInputError("Confirm that the funds are visible on the bank account.");
    const order = await db.order.findUniqueOrThrow({ where: { id } });
    if (order.status !== "AWAITING_TRANSFER" || order.paymentProvider !== "bank_transfer") throw new AdminInputError("This order is not awaiting a bank transfer.");
    await markOrderPaid({ orderId: id, provider: "bank_transfer", providerRef: ref, amount: order.chargeAmount, currency: order.chargeCurrency, raw: { confirmedBy: user.id, at: new Date().toISOString() } });
    await audit(user.id, "BANK_TRANSFER_CONFIRMED", "Order", id, { reference: ref });
    return "Transfer recorded; order marked as paid.";
  });
}

export async function setOrderStatus(fd: FormData) {
  const user = await requireStaff();
  const id = str(fd, "orderId", 40);
  await run(path(id), async () => {
    const to = str(fd, "status", 30);
    const order = await db.order.findUniqueOrThrow({ where: { id } });
    if (to === "CANCELLED") {
      if (!["PENDING_PAYMENT", "AWAITING_TRANSFER", "PAYMENT_FAILED"].includes(order.status)) throw new AdminInputError("Paid orders must be refunded, not cancelled.");
      await cancelOrder(id, user.id);
    } else if (to === "PROCESSING") {
      const r = await db.order.updateMany({ where: { id, status: "PAID" }, data: { status: "PROCESSING" } });
      if (!r.count) throw new AdminInputError("Only paid orders can move to “in preparation”.");
    } else throw new AdminInputError("Status changes to shipped/delivered happen through shipments; paid status only through verified payments.");
    await audit(user.id, "STATUS", "Order", id, { from: order.status, to });
    return "Status updated";
  });
}

export async function addShipment(fd: FormData) {
  const user = await requireStaff();
  const id = str(fd, "orderId", 40);
  await run(path(id), async () => {
    const carrier = str(fd, "carrier", 40).toLowerCase();
    if (!carrier) throw new AdminInputError("Carrier is required");
    const order = await db.order.findUniqueOrThrow({ where: { id } });
    const insuredValue = str(fd, "insuredValue") ? parseMajor(str(fd, "insuredValue"), decimalsFor(order.baseCurrency)) : null;
    await createShipment(id, {
      carrier, service: optStr(fd, "service", 80) ?? undefined, trackingNumber: optStr(fd, "trackingNumber", 80) ?? undefined, trackingUrl: optStr(fd, "trackingUrl", 500) ?? undefined,
      insured: bool(fd, "insured"), insuredValue: insuredValue ?? undefined, packages: [{ count: int(fd, "packages", { min: 1, max: 50 }) ?? 1 }],
    }, user.id);
    return "Shipment created";
  });
}

export async function editShipment(fd: FormData) {
  const user = await requireStaff();
  const id = str(fd, "orderId", 40);
  await run(path(id), async () => {
    const status = str(fd, "status") as ShipmentStatus;
    if (!SHIP_STATUSES.includes(status)) throw new AdminInputError("Invalid status");
    await updateShipment(str(fd, "shipmentId", 40), { status, trackingNumber: optStr(fd, "trackingNumber", 80) ?? undefined, carrier: optStr(fd, "carrier", 40)?.toLowerCase(), notify: bool(fd, "notify") }, user.id);
    return "Shipment updated";
  });
}

export async function refund(fd: FormData) {
  const user = await requireStaff(true);
  const id = str(fd, "orderId", 40);
  await run(path(id), async () => {
    const payment = await db.payment.findUniqueOrThrow({ where: { id: str(fd, "paymentId", 40) } });
    const amount = parseMajor(str(fd, "amount"), decimalsFor(payment.currency));
    if (!amount) throw new AdminInputError("Enter an amount in the payment currency.");
    const r = await refundPayment(payment.id, amount, str(fd, "reason", 300) || "Refund", user.id, optStr(fd, "manualReference", 120) ?? undefined);
    return r.status === "MANUAL_REQUIRED"
      ? "This provider has no refund API. Refund from the provider back-office, then record it here with its reference."
      : `Refund ${r.status.toLowerCase()}`;
  });
}

export async function updateQuote(fd: FormData) {
  const user = await requireStaff();
  await run("/admin/orders?tab=quotes", async () => {
    const id = str(fd, "id", 40);
    const status = str(fd, "status", 20);
    if (!["NEW", "QUOTED", "ACCEPTED", "DECLINED", "CLOSED"].includes(status)) throw new AdminInputError("Invalid status");
    const reply = optStr(fd, "customerReply", 4000) ?? null;
    const before = await db.quoteRequest.findUnique({ where: { id }, select: { customerReply: true } });
    if (!before) throw new AdminInputError("Quote not found");
    const replyChanged = (before.customerReply ?? null) !== reply;
    await db.quoteRequest.update({
      where: { id },
      data: { status, adminNote: optStr(fd, "adminNote", 2000), customerReply: reply, ...(replyChanged ? { repliedAt: reply ? new Date() : null } : {}) },
    });
    await audit(user.id, "update", "QuoteRequest", id, { status });
  });
}

export async function updateReturn(fd: FormData) {
  const user = await requireStaff();
  await run("/admin/orders?tab=returns", async () => {
    const id = str(fd, "id", 40);
    const status = str(fd, "status", 20);
    if (!["REQUESTED", "APPROVED", "REJECTED", "RECEIVED", "REFUNDED"].includes(status)) throw new AdminInputError("Invalid status");
    await db.returnRequest.update({ where: { id }, data: { status: status as never, adminNote: optStr(fd, "adminNote", 2000) } });
    await audit(user.id, "update", "ReturnRequest", id, { status });
  });
}
