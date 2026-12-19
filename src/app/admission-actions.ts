"use server";

import { headers } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { z } from "zod";
import { currentIdentity } from "@/server/auth";
import { identityWrite, appOrigin, allowed, requestIp } from "@/server/identity";
import { admit, cancelFree, confirmFree } from "@/server/admission";
import { bookingSchema } from "@/lib/booking-schema";
import { tokenPattern } from "@/server/ticket-token";
import type { Prisma } from "@/generated/prisma/client";
import { validSessionCsrf } from "@/server/payment-http";

async function write<T>(form: FormData, work: (tx: Prisma.TransactionClient, actor: { id: string; organizerId?: string }) => Promise<T>, organizer = false, booking = false) {
  const request = await headers();
  if (request.get("origin") !== appOrigin()) redirect("/account?status=forbidden");
  const session = await currentIdentity();
  if (!session) redirect("/login");
  if (!validSessionCsrf(session, form.get("_csrf"))) redirect("/account?status=forbidden");
  if (!await allowed("admission/" + session.id, organizer ? 300 : 80, 5)) redirect("/account?status=limited");
  if (booking && (!await allowed("booking/" + session.id, 10, 1) || !await allowed("booking-ip/" + requestIp(request), 500, 1))) {
    redirect("/account?status=limited");
  }
  return identityWrite(async (tx) => {
    const user = await tx.user.findFirst({ where: { id: session.id, sessionVersion: session.version,
      verifiedAt: { not: null }, status: "ACTIVE" }, select: {
      id: true, role: true, application: { select: { id: true, status: true } },
    } });
    if (!user || (organizer && (user.role !== "ORGANIZER" || user.application?.status !== "APPROVED"))) {
      redirect("/account?status=forbidden");
    }
    return work(tx, { id: user.id, organizerId: user.application?.id });
  });
}

export async function bookFree(form: FormData) {
  const eventId = z.uuid().safeParse(form.get("eventId")).data;
  if (!eventId) notFound();
  const fields = bookingSchema.safeParse({
    ...Object.fromEntries(form),
    guests: form.getAll("guestName").map((name, index) => ({ name, tierId: form.getAll("tierId")[index] })),
  });
  const path = "/checkout/" + eventId;
  if (!fields.success) redirect(path + "?status=invalid");
  const result = await write(form, (tx, user) => confirmFree(tx, user.id, fields.data), false, true);
  if (result.id) redirect("/account/bookings/" + result.id);
  redirect(path + "?status=" + result.error);
}

export async function cancelBooking(form: FormData) {
  const id = z.uuid().safeParse(form.get("id")).data;
  if (!id) notFound();
  const status = await write(form, (tx, user) => cancelFree(tx, user.id, id));
  if (status === "missing") notFound();
  redirect("/account/bookings/" + id + "?status=" + status);
}

export async function checkIn(form: FormData) {
  const eventId = z.uuid().safeParse(form.get("eventId")).data;
  if (!eventId) notFound();
  const token = z.string().trim().regex(tokenPattern).safeParse(form.get("token")).data;
  const id = z.uuid().safeParse(form.get("ticketId")).data;
  const path = "/organizer/events/" + eventId + "/check-in";
  if (!token && !id) redirect(path + "?status=invalid");
  const result = await write(form, (tx, user) => admit(tx, eventId, user.organizerId!, user.id, token ? { token } : { id: id! }), true);
  if (result.status === "missing") notFound();
  redirect(path + "?status=" + result.status + (result.time ? "&time=" + encodeURIComponent(result.time.toISOString()) : ""));
}

export async function readNotification(form: FormData) {
  const id = z.uuid().safeParse(form.get("id")).data;
  if (!id) notFound();
  await write(form, (tx, user) => tx.notification.updateMany({ where: { id, userId: user.id, readAt: null }, data: { readAt: new Date() } }));
  redirect("/account/notifications");
}
