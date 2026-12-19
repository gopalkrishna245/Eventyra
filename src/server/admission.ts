import "server-only";
import { createHash, randomUUID } from "node:crypto";
import type { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { admissionOpen, attendeeLimit, canCancel, termsVersion } from "@/lib/admission";
import type { bookingSchema } from "@/lib/booking-schema";
import { visibleEvent } from "./catalog";
import { newTicket, ticketDigest } from "./ticket-token";
import { holdMinutes, inventoryFilter, paidTermsVersion } from "@/lib/payment";
import { paidEnabled } from "./razorpay";

type Tx = Prisma.TransactionClient;
type Input = z.output<typeof bookingSchema>;

export async function lockEvent(tx: Tx, id: string) {
  await tx.$queryRaw`SELECT id FROM eventora.events WHERE id = ${id}::uuid FOR UPDATE`;
  await tx.$queryRaw`SELECT id FROM eventora.ticket_types WHERE "eventId" = ${id}::uuid ORDER BY id FOR UPDATE`;
  const [row] = await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
  return row.now;
}

export async function bookingNotice(tx: Tx, booking: { id: string; userId: string; reference: string }, kind: "CONFIRMED" | "CANCELLED") {
  const businessKey = booking.id + "/" + kind;
  const message = kind === "CONFIRMED" ? "Your booking " + booking.reference + " is confirmed." :
    "Your booking " + booking.reference + " has been cancelled.";
  await tx.notification.create({ data: { userId: booking.userId, bookingId: booking.id, kind, message, dedupeKey: businessKey } });
  await tx.outboxJob.create({ data: { userId: booking.userId, bookingId: booking.id, kind, businessKey } });
}

export async function confirmFree(tx: Tx, userId: string, input: Input) {
  const now = await lockEvent(tx, input.eventId);
  const requestHash = createHash("sha256").update(JSON.stringify({
    event: input.eventId, version: input.version, terms: input.terms, guests: input.guests,
    ...(input.expectedTotal !== undefined && { expectedTotal: input.expectedTotal }),
  })).digest("hex");
  const previous = await tx.booking.findUnique({ where: { userId_requestKey: { userId, requestKey: input.requestKey } } });
  if (previous) return previous.requestHash === requestHash ? { id: previous.id } : { error: "conflict" };
  const event = await tx.event.findFirst({ where: { id: input.eventId, ...visibleEvent }, include: { tiers: true } });
  if (!event || event.version !== input.version || now >= event.startsAt) return { error: "closed" };
  const grouped = new Map<string, string[]>();
  for (const guest of input.guests) {
    const attendees = grouped.get(guest.tierId) ?? [];
    attendees.push(guest.name);
    grouped.set(guest.tierId, attendees);
  }
  const existing = await tx.bookingItem.groupBy({
    by: ["ticketTypeId"], where: { booking: { eventId: event.id, ...inventoryFilter(now) } }, _sum: { quantity: true },
  });
  const buyer = await tx.bookingItem.aggregate({
    where: { booking: { eventId: event.id, userId, ...inventoryFilter(now) } }, _sum: { quantity: true },
  });
  if ((buyer._sum.quantity ?? 0) + input.guests.length > attendeeLimit) return { error: "limit" };
  if (existing.reduce((n, item) => n + (item._sum.quantity ?? 0), 0) + input.guests.length > event.capacity) return { error: "soldout" };
  const selections = [];
  for (const [tierId, guests] of grouped) {
    const tier = event.tiers.find((item) => item.id === tierId);
    if (!tier || now < tier.saleStart || now >= tier.saleEnd) return { error: "closed" };
    const used = existing.find((item) => item.ticketTypeId === tierId)?._sum.quantity ?? 0;
    if (used + guests.length > tier.capacity) return { error: "soldout" };
    selections.push({ tier, guests });
  }
  const total = selections.reduce((sum, { tier, guests }) => sum + tier.pricePaise * guests.length, 0);
  const paid = total > 0;
  if (paid && (!paidEnabled() || input.terms !== paidTermsVersion || input.expectedTotal !== total)) return { error: "quote" };
  if (!paid && (input.terms !== termsVersion || (input.expectedTotal !== undefined && input.expectedTotal !== 0))) return { error: "quote" };
  const deadline = new Date(Math.min(now.getTime() + holdMinutes * 60_000, event.startsAt.getTime(),
    ...selections.map(({ tier }) => tier.saleEnd.getTime())));
  const reference = "EV-" + randomUUID().replaceAll("-", "").toUpperCase();
  const booking = await tx.booking.create({ data: {
    userId, eventId: event.id, reference,
    requestKey: input.requestKey, requestHash, termsVersion: input.terms,
    totalPaise: total, status: paid ? "HELD" : "CONFIRMED", confirmedAt: paid ? null : now, expiresAt: paid ? deadline : null,
    ...(paid && { paymentOrder: { create: { amountPaise: total, receipt: reference } } }),
    items: { create: selections.map(({ tier, guests }) => ({
      ticketTypeId: tier.id, tierNameSnapshot: tier.name, quantity: guests.length, unitPaise: tier.pricePaise,
      guests: { create: guests.map((attendeeName, index) => {
        const id = randomUUID();
        return { id, ordinal: index + 1, attendeeName, ...(paid ? {} : { ticket: { create: newTicket(id) } }) };
      }) },
    })) },
  } });
  if (!paid) await bookingNotice(tx, booking, "CONFIRMED");
  return { id: booking.id };
}

export async function cancelFree(tx: Tx, userId: string, id: string) {
  const booking = await tx.booking.findFirst({ where: { id, userId }, select: { eventId: true } });
  if (!booking) return "missing";
  const now = await lockEvent(tx, booking.eventId);
  const record = await tx.booking.findFirst({ where: { id, userId }, include: { event: true } });
  if (!record) return "missing";
  if (record.status === "CANCELLED") return "cancelled";
  if (record.status === "EXPIRED") return "expired";
  if (record.status === "HELD") {
    await tx.booking.update({ where: { id }, data: { status: "CANCELLED", cancelledAt: now } });
    await bookingNotice(tx, record, "CANCELLED");
    return "cancelled";
  }
  if (record.totalPaise > 0) return "finalsale";
  const admitted = await tx.checkIn.count({ where: { ticket: { guest: { bookingItem: { bookingId: id } } } } });
  if (!canCancel(now, record.event.startsAt, admitted > 0)) return "closed";
  await tx.digitalTicket.updateMany({ where: { guest: { bookingItem: { bookingId: id } } }, data: { voidedAt: now } });
  await tx.booking.update({ where: { id }, data: { status: "CANCELLED", cancelledAt: now } });
  await bookingNotice(tx, record, "CANCELLED");
  return "cancelled";
}

export async function cancelEventBookings(tx: Tx, eventId: string, now: Date) {
  // Preserve admitted ticket/check-in records and cancel every remaining booking atomically.
  const bookings = await tx.booking.findMany({ where: { eventId, status: { in: ["CONFIRMED", "HELD"] } },
    select: { id: true, userId: true, reference: true, paymentOrder: { select: { payments: { where: { winner: true }, select: { id: true, amountPaise: true, currency: true } } } } } });
  if (!bookings.length) return;
  await tx.digitalTicket.updateMany({
    where: { checkIn: null, guest: { bookingItem: { booking: { eventId, status: "CONFIRMED" } } } },
    data: { voidedAt: now },
  });
  await tx.booking.updateMany({ where: { eventId, status: { in: ["CONFIRMED", "HELD"] } }, data: { status: "CANCELLED", cancelledAt: now } });
  const refunds = bookings.flatMap((booking) => booking.paymentOrder?.payments ?? [])
    .filter((payment) => payment.currency === "INR")
    .map((payment) => ({ paymentId: payment.id, amountPaise: payment.amountPaise, reason: "EVENT_CANCELLED" }));
  if (refunds.length) await tx.refund.createMany({ data: refunds, skipDuplicates: true });
  await tx.notification.createMany({ data: bookings.map((booking) => ({
    userId: booking.userId, bookingId: booking.id, kind: "CANCELLED",
    message: "The event was cancelled. Booking " + booking.reference + " is cancelled.", dedupeKey: booking.id + "/CANCELLED",
  })) });
  await tx.outboxJob.createMany({ data: bookings.map((booking) => ({
    userId: booking.userId, bookingId: booking.id, kind: "CANCELLED", businessKey: booking.id + "/CANCELLED",
  })) });
}

export async function admit(tx: Tx, eventId: string, organizerId: string, operatorId: string,
  candidate: { token: string } | { id: string }) {
  const now = await lockEvent(tx, eventId);
  const event = await tx.event.findFirst({ where: { id: eventId, organizerId } });
  if (!event) return { status: "missing" };
  if (event.status !== "PUBLISHED" || !admissionOpen(now, event.startsAt, event.endsAt)) return { status: "window" };
  const ticket = await tx.digitalTicket.findFirst({ where: {
    ...("token" in candidate ? { tokenDigest: ticketDigest(candidate.token) } : { id: candidate.id }),
    guest: { bookingItem: { booking: { eventId, status: "CONFIRMED" } } }, voidedAt: null,
  }, include: { checkIn: true, guest: true } });
  if (!ticket) return { status: "invalid" };
  if (ticket.checkIn) return { status: "duplicate", time: ticket.checkIn.scannedAt };
  await tx.checkIn.create({ data: { ticketId: ticket.id, operatorId, scannedAt: now } });
  await tx.auditLog.create({ data: { actorId: operatorId, targetId: ticket.id, action: "CHECK_IN",
    reason: "token" in candidate ? "QR admission" : "Roster admission" } });
  return { status: "admitted" };
}
