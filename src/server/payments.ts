import "server-only";
import { randomUUID } from "node:crypto";
import { database } from "./db";
import { identityWrite } from "./identity";
import { lockEvent, bookingNotice } from "./admission";
import { newTicket } from "./ticket-token";
import { visibleEvent } from "./catalog";
import { queueFullRefund } from "./payment-ledger";
import { createOrder, findOrders, fetchPayment, fetchRefund, listPayments, listRefunds, createRefund,
  orderShape, paymentShape, refundShape, paidEnabled } from "./razorpay";
import { z } from "zod";

type ProviderOrder = z.infer<typeof orderShape>;
type ProviderPayment = z.infer<typeof paymentShape>;
type ProviderRefund = z.infer<typeof refundShape>;

async function bindOrder(id: string, remote: ProviderOrder) {
  await identityWrite(async (tx) => {
    const order = await tx.paymentOrder.findUniqueOrThrow({ where: { id } });
    if (remote.receipt !== order.receipt || remote.amount !== order.amountPaise || remote.currency !== order.currency ||
        (order.providerOrderId && order.providerOrderId !== remote.id)) {
      await tx.paymentOrder.update({ where: { id }, data: { status: "REVIEW", errorCode: "ORDER_MISMATCH" } });
      return;
    }
    await tx.paymentOrder.update({ where: { id }, data: {
      providerOrderId: remote.id, status: order.status === "PAID" ? "PAID" : "OPEN", errorCode: null,
      nextCheckAt: new Date(Date.now() + 60_000),
    } });
  });
}

// Claim before the network call. A lost response is recovered by receipt; no blind second POST.
export async function prepareOrder(bookingId: string, userId: string) {
  const db = database();
  if (!paidEnabled()) return null;
  const claim = await identityWrite(async (tx) => {
    const order = await tx.paymentOrder.findFirst({ where: { bookingId, booking: { userId } }, include: { booking: true } });
    if (!order) return null;
    const now = await lockEvent(tx, order.booking.eventId);
    const current = await tx.paymentOrder.findUniqueOrThrow({ where: { id: order.id }, include: { booking: { include: { user: true } } } });
    const event = await tx.event.findFirst({ where: { id: current.booking.eventId, ...visibleEvent } });
    if (!event || current.booking.user.status !== "ACTIVE" || !current.booking.user.verifiedAt ||
        current.booking.status !== "HELD" || !current.booking.expiresAt || current.booking.expiresAt <= now) return null;
    if (current.providerOrderId) return { order: current, create: false };
    if (current.submittedAt) return null;
    await tx.paymentOrder.update({ where: { id: current.id }, data: { submittedAt: now, nextCheckAt: new Date(now.getTime() + 60_000) } });
    return { order: current, create: true };
  });
  if (!claim) return null;
  if (claim.create) {
    try { await bindOrder(claim.order.id, await createOrder(claim.order.receipt, claim.order.amountPaise)); }
    catch { await db.paymentOrder.updateMany({ where: { id: claim.order.id, providerOrderId: null }, data: { status: "REVIEW", errorCode: "ORDER_CREATE_UNCERTAIN" } }); }
  }
  return db.paymentOrder.findFirst({ where: { id: claim.order.id, status: "OPEN", providerOrderId: { not: null },
    booking: { userId, status: "HELD", expiresAt: { gt: new Date() }, event: visibleEvent, user: { status: "ACTIVE" } } } });
}

export async function observePayment(remote: ProviderPayment, expectedOrderId?: string) {
  if (expectedOrderId && remote.order_id !== expectedOrderId) return "mismatch";
  return identityWrite(async (tx) => {
    const found = await tx.paymentOrder.findUnique({ where: { providerOrderId: remote.order_id }, include: { booking: true } });
    if (!found) return "unknown";
    const now = await lockEvent(tx, found.booking.eventId);
    const order = await tx.paymentOrder.findUniqueOrThrow({ where: { id: found.id }, include: { booking: { include: { user: true } } } });
    const booking = order.booking;
    const previous = await tx.payment.findUnique({ where: { providerPaymentId: remote.id } });
    if (previous && previous.orderId !== order.id) return "mismatch";
    const captured = remote.status === "captured" && remote.captured !== false;
    const fullyRefunded = remote.status === "refunded" || (remote.amount_refunded ?? 0) >= remote.amount;
    const terminal = previous?.status === "CAPTURED" || previous?.status === "REFUNDED";
    const status = fullyRefunded ? "REFUNDED" : terminal ? previous.status : remote.status.toUpperCase();
    const payment = await tx.payment.upsert({ where: { providerPaymentId: remote.id }, create: {
      orderId: order.id, providerPaymentId: remote.id, status, amountPaise: remote.amount,
      currency: remote.currency, capturedAt: captured || fullyRefunded ? now : null,
    }, update: { status, ...(captured && !previous?.capturedAt ? { capturedAt: now } : {}) } });
    if (payment.amountPaise !== remote.amount || payment.currency !== remote.currency) {
      await tx.payment.update({ where: { id: payment.id }, data: { reviewReason: "PROVIDER_AMOUNT_CHANGED" } });
      return "review";
    }
    if (fullyRefunded) {
      // A dashboard refund can arrive outside the local refund workflow.
      if (payment.winner && booking.status === "CONFIRMED") {
        await tx.booking.update({ where: { id: booking.id }, data: { status: "CANCELLED", cancelledAt: now } });
        await tx.digitalTicket.updateMany({ where: { checkIn: null, guest: { bookingItem: { bookingId: booking.id } } }, data: { voidedAt: now } });
        await bookingNotice(tx, booking, "CANCELLED");
      }
      if (!await tx.refund.findUnique({ where: { paymentId: payment.id } })) {
        await tx.payment.update({ where: { id: payment.id }, data: { reviewReason: "EXTERNAL_REFUND" } });
      }
      return "refunded";
    }
    if (!captured || payment.status === "REFUNDED") return "pending";
    if (payment.winner) return booking.status === "CONFIRMED" ? "confirmed" : "cancelled";
    const winner = await tx.payment.findFirst({ where: { orderId: order.id, winner: true } });
    const visible = await tx.event.findFirst({ where: { id: booking.eventId, ...visibleEvent } });
    const exact = remote.amount === order.amountPaise && remote.amount === booking.totalPaise && remote.currency === "INR";
    const refundable = (remote.amount_refunded ?? 0) === 0;
    if (winner || !exact || !refundable || booking.status !== "HELD" || !booking.expiresAt ||
        booking.expiresAt <= now || !visible || booking.user.status !== "ACTIVE") {
      const reason = !exact ? "CAPTURE_MISMATCH" : !refundable ? "PARTIAL_EXTERNAL_REFUND" : winner ? "SURPLUS_CAPTURE" : "LATE_OR_INELIGIBLE_CAPTURE";
      await tx.payment.update({ where: { id: payment.id }, data: { reviewReason: reason } });
      if (!winner) await tx.paymentOrder.update({ where: { id: order.id }, data: { status: "REVIEW", errorCode: reason } });
      if (booking.status === "HELD") await tx.booking.update({ where: { id: booking.id }, data: { status: "EXPIRED" } });
      if (refundable && remote.currency === "INR") await queueFullRefund(tx, payment, reason);
      if (previous?.reviewReason !== reason) await tx.auditLog.create({ data: { action: "PAYMENT_REVIEW", targetId: payment.id, reason } });
      return "review";
    }
    const guests = await tx.bookingGuest.findMany({ where: { bookingItem: { bookingId: booking.id } }, select: { id: true } });
    await tx.digitalTicket.createMany({ data: guests.map((guest) => ({ guestId: guest.id, ...newTicket(guest.id) })) });
    await tx.payment.update({ where: { id: payment.id }, data: { winner: true, reviewReason: null } });
    await tx.paymentOrder.update({ where: { id: order.id }, data: { status: "PAID", errorCode: null } });
    await tx.booking.update({ where: { id: booking.id }, data: { status: "CONFIRMED", confirmedAt: now } });
    await bookingNotice(tx, booking, "CONFIRMED");
    await tx.auditLog.create({ data: { action: "PAYMENT_CAPTURED", targetId: payment.id, reason: "Verified TEST capture" } });
    return "confirmed";
  });
}

export async function reconcilePayment(id: string, expectedOrderId?: string) {
  return observePayment(await fetchPayment(id), expectedOrderId);
}

async function applyRefund(id: string, remote: ProviderRefund) {
  return identityWrite(async (tx) => {
    const refund = await tx.refund.findUniqueOrThrow({ where: { id }, include: { payment: { include: { order: true } } } });
    if (refund.status === "SUCCEEDED") return;
    if (remote.payment_id !== refund.payment.providerPaymentId || remote.amount !== refund.amountPaise || remote.currency !== "INR" ||
        (refund.providerRefundId && refund.providerRefundId !== remote.id)) {
      await tx.refund.update({ where: { id }, data: { status: "FAILED", errorCode: "REFUND_MISMATCH" } });
      return;
    }
    const status = remote.status === "processed" ? "SUCCEEDED" : remote.status === "failed" ? "FAILED" : "PENDING";
    await tx.refund.update({ where: { id }, data: { providerRefundId: remote.id, status,
      completedAt: status === "SUCCEEDED" ? new Date() : null, errorCode: status === "FAILED" ? "PROVIDER_REFUND_FAILED" : null } });
    if (status === "SUCCEEDED") {
      await tx.payment.update({ where: { id: refund.paymentId }, data: { status: "REFUNDED" } });
      await tx.auditLog.create({ data: { action: "REFUND_COMPLETED", targetId: refund.id, reason: refund.reason } });
    }
  });
}

export async function reconcileRefund(providerRefundId: string) {
  const remote = await fetchRefund(providerRefundId);
  const receipt = z.uuid().safeParse(remote.receipt).data;
  const refund = await database().refund.findFirst({ where: { OR: [
    { providerRefundId }, ...(receipt ? [{ id: receipt }] : []),
  ] } });
  if (refund) await applyRefund(refund.id, remote);
  else await reconcilePayment(remote.payment_id);
}

export async function expireReservations() {
  const due = await database().booking.findMany({ where: { status: "HELD", expiresAt: { lte: new Date() } },
    select: { id: true, eventId: true }, take: 100 });
  for (const item of due) await identityWrite(async (tx) => {
    const now = await lockEvent(tx, item.eventId);
    await tx.booking.updateMany({ where: { id: item.id, status: "HELD", expiresAt: { lte: now } }, data: { status: "EXPIRED" } });
  });
  return due.length;
}

export async function reconcileOrders() {
  const db = database();
  const rows = await db.paymentOrder.findMany({ where: {
    nextCheckAt: { lte: new Date() }, OR: [{ leaseUntil: null }, { leaseUntil: { lt: new Date() } }],
  }, orderBy: { nextCheckAt: "asc" }, take: 5 });
  for (const row of rows) {
    const lease = randomUUID();
    const claimed = await db.paymentOrder.updateMany({ where: { id: row.id, OR: [{ leaseUntil: null }, { leaseUntil: { lt: new Date() } }] },
      data: { leaseToken: lease, leaseUntil: new Date(Date.now() + 120_000) } });
    if (!claimed.count) continue;
    let interval = row.status === "PAID" ? 600_000 : 60_000;
    try {
      let order = await db.paymentOrder.findUniqueOrThrow({ where: { id: row.id }, include: { booking: true } });
      if (!order.providerOrderId && !order.submittedAt && order.booking.status === "HELD") {
        await prepareOrder(order.bookingId, order.booking.userId);
      } else if (!order.providerOrderId && order.submittedAt) {
        const matches = (await findOrders(order.receipt)).items.filter((item) => item.receipt === order.receipt);
        if (matches.length === 1) await bindOrder(order.id, matches[0]);
        else if (matches.length > 1) await db.paymentOrder.update({ where: { id: order.id }, data: { status: "REVIEW", errorCode: "DUPLICATE_PROVIDER_ORDERS" } });
      }
      order = await db.paymentOrder.findUniqueOrThrow({ where: { id: row.id }, include: { booking: true } });
      if (order.booking.status === "EXPIRED" || order.booking.status === "CANCELLED") interval = order.submittedAt ? 600_000 : 3_600_000;
      if (order.providerOrderId) {
        const result = await listPayments(order.providerOrderId);
        for (const payment of result.items) await observePayment(payment, order.providerOrderId);
      }
    } catch {
      await db.paymentOrder.updateMany({ where: { id: row.id, leaseToken: lease }, data: { errorCode: "RECONCILE_RETRY" } });
    } finally {
      await db.paymentOrder.updateMany({ where: { id: row.id, leaseToken: lease }, data: {
        leaseToken: null, leaseUntil: null, nextCheckAt: new Date(Date.now() + interval),
      } });
    }
  }
  return rows.length;
}

export async function processRefunds() {
  const db = database();
  const rows = await db.refund.findMany({ where: { status: "PENDING", nextCheckAt: { lte: new Date() },
    OR: [{ leaseUntil: null }, { leaseUntil: { lt: new Date() } }] },
    include: { payment: true }, orderBy: { nextCheckAt: "asc" }, take: 5 });
  for (const row of rows) {
    const lease = randomUUID();
    const claim = await db.refund.updateMany({ where: { id: row.id, status: "PENDING", OR: [{ leaseUntil: null }, { leaseUntil: { lt: new Date() } }] },
      data: { attempts: { increment: 1 }, leaseToken: lease, leaseUntil: new Date(Date.now() + 120_000) } });
    if (!claim.count) continue;
    try {
      let remote: ProviderRefund | undefined;
      if (row.providerRefundId) remote = await fetchRefund(row.providerRefundId);
      else {
        const refunds = (await listRefunds(row.payment.providerPaymentId)).items;
        remote = refunds.find((refund) => refund.receipt === row.id);
        const reserved = refunds.filter((refund) => refund.status !== "failed").reduce((sum, refund) => sum + refund.amount, 0);
        if (!remote && reserved > 0) {
          await db.refund.update({ where: { id: row.id }, data: { status: "FAILED", errorCode: "EXTERNAL_REFUND_REVIEW" } });
          continue;
        }
        if (!remote) remote = await createRefund(row.payment.providerPaymentId, row.id, row.amountPaise);
      }
      await applyRefund(row.id, remote);
    } catch {
      await db.refund.updateMany({ where: { id: row.id, leaseToken: lease, status: "PENDING" },
        data: { errorCode: "REFUND_RETRY", ...(row.attempts >= 9 && { status: "FAILED" }) } });
    } finally {
      await db.refund.updateMany({ where: { id: row.id, leaseToken: lease }, data: {
        leaseToken: null, leaseUntil: null, nextCheckAt: new Date(Date.now() + 60_000),
      } });
    }
  }
  return rows.length;
}
