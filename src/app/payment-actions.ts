"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { currentIdentity } from "@/server/auth";
import { appOrigin, identityWrite } from "@/server/identity";
import { lockEvent, bookingNotice } from "@/server/admission";
import { queueFullRefund } from "@/server/payment-ledger";
import { validSessionCsrf } from "@/server/payment-http";

export async function adminRefund(form: FormData) {
  if ((await headers()).get("origin") !== appOrigin()) redirect("/account?status=forbidden");
  const identity = await currentIdentity();
  if (!identity) redirect("/login");
  if (!validSessionCsrf(identity, form.get("_csrf"))) redirect("/account?status=forbidden");
  const input = z.object({ id: z.uuid(), reason: z.string().trim().min(3).max(500) }).safeParse(Object.fromEntries(form));
  if (!input.success) redirect("/admin/payments?status=invalid");
  const saved = await identityWrite(async (tx) => {
    const admin = await tx.user.findFirst({ where: { id: identity.id, sessionVersion: identity.version, role: "ADMIN",
      status: "ACTIVE", verifiedAt: { not: null } }, select: { id: true } });
    if (!admin) redirect("/account?status=forbidden");
    const current = await tx.payment.findUnique({ where: { id: input.data.id }, include: { order: { include: { booking: true } } } });
    if (!current || current.status !== "CAPTURED" || current.currency !== "INR") return false;
    const now = await lockEvent(tx, current.order.booking.eventId);
    const payment = await tx.payment.findUniqueOrThrow({ where: { id: current.id }, include: { refund: true, order: { include: { booking: true } } } });
    if (payment.refund || payment.status !== "CAPTURED") return false;
    const booking = payment.order.booking;
    if (payment.winner && booking.status === "CONFIRMED") {
      if (await tx.checkIn.count({ where: { ticket: { guest: { bookingItem: { bookingId: booking.id } } } } })) return false;
      await tx.digitalTicket.updateMany({ where: { guest: { bookingItem: { bookingId: booking.id } } }, data: { voidedAt: now } });
      await tx.booking.update({ where: { id: booking.id }, data: { status: "CANCELLED", cancelledAt: now } });
      await bookingNotice(tx, booking, "CANCELLED");
    }
    await queueFullRefund(tx, payment, "ADMIN_REFUND");
    await tx.auditLog.create({ data: { actorId: admin.id, targetId: payment.id, action: "REFUND_REQUESTED", reason: input.data.reason } });
    return true;
  });
  redirect("/admin/payments?status=" + (saved ? "saved" : "conflict"));
}
