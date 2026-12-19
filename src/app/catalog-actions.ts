"use server";

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { z } from "zod";
import { currentIdentity } from "@/server/auth";
import { database } from "@/server/db";
import { allowed, appOrigin, emailField, identityWrite, requestIp } from "@/server/identity";
import { removeBanner, storeBanner } from "@/server/banner";
import { visibleEvent } from "@/server/catalog";
import { lockEvent, cancelEventBookings } from "@/server/admission";
import { eventFields, isEditable } from "@/lib/catalog";
import type { Prisma } from "@/generated/prisma/client";
import { validSessionCsrf } from "@/server/payment-http";

const uuid = z.uuid();
const version = z.string().regex(/^\d{1,9}$/).transform(Number);
const updateKey = z.object({ id: uuid, version });
const reasonField = z.string().trim().min(3).max(500);

async function originGuard() {
  const request = await headers();
  if (request.get("origin") !== appOrigin()) redirect("/account?status=forbidden");
  return requestIp(request);
}

async function actor(tx: Prisma.TransactionClient, identity: NonNullable<Awaited<ReturnType<typeof currentIdentity>>>) {
  const user = await tx.user.findFirst({
    where: { id: identity.id, sessionVersion: identity.version, status: "ACTIVE", verifiedAt: { not: null } },
    select: { id: true, role: true, application: { select: { id: true, status: true } } },
  });
  if (!user) redirect("/account?status=forbidden");
  return user;
}

async function mutation<T>(form: FormData, work: (tx: Prisma.TransactionClient, user: Awaited<ReturnType<typeof actor>>) => Promise<T>) {
  await originGuard();
  const identity = await currentIdentity();
  if (!identity) redirect("/login");
  if (!validSessionCsrf(identity, form.get("_csrf"))) redirect("/account?status=forbidden");
  return identityWrite(async (tx) => work(tx, await actor(tx, identity)));
}

function owner(user: Awaited<ReturnType<typeof actor>>) {
  if (user.role !== "ORGANIZER" || user.application?.status !== "APPROVED") redirect("/account?status=forbidden");
  return user.application.id;
}

const editUrl = (id: string) => `/organizer/events/${id}/edit`;
const adminUrl = (id: string) => `/admin/events/${id}`;

export async function saveEvent(form: FormData) {
  const id = uuid.safeParse(form.get("id")).data;
  const expected = version.safeParse(form.get("version")).data;
  if (form.has("id") && (!id || expected === undefined)) notFound();
  const path = id ? editUrl(id) : "/organizer/events/new";
  const input = eventFields.safeParse({
    ...Object.fromEntries(form),
    tiers: form.getAll("tierName").map((name, index) => ({
      name, capacity: form.getAll("tierCapacity")[index], saleStart: form.getAll("tierStart")[index],
      saleEnd: form.getAll("tierEnd")[index],
      pricePaise: form.getAll("tierPrice")[index],
    })),
  });
  if (!input.success) redirect(path + "?status=invalid");
  const { tiers, ...details } = input.data;
  const saved = await mutation(form, async (tx, user) => {
    const organizerId = owner(user);
    if (id) {
      await lockEvent(tx, id);
      const current = await tx.event.findFirst({ where: { id, organizerId } });
      if (!current) notFound();
      if (!isEditable(current.status) || current.version !== expected || await tx.booking.count({ where: { eventId: id } })) return null;
    }
    if (!await tx.eventCategory.findFirst({ where: { id: details.categoryId, archivedAt: null } })) return null;
    if (id) {
      await tx.ticketType.deleteMany({ where: { eventId: id } });
      return tx.event.update({ where: { id }, data: {
        ...details, status: "DRAFT", version: { increment: 1 }, tiers: { create: tiers },
      }, select: { id: true } });
    }
    const prefix = details.title.toLowerCase().replace(/[^a-z\d]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
    return tx.event.create({ data: {
      ...details, organizerId, slug: (prefix || "event") + "-" + randomUUID(), tiers: { create: tiers },
    }, select: { id: true } });
  });
  redirect(saved ? editUrl(saved.id) + "?status=saved" : path + "?status=conflict");
}

export async function submitEvent(form: FormData) {
  const key = updateKey.safeParse(Object.fromEntries(form)).data;
  if (!key) notFound();
  const ok = await mutation(form, async (tx, user) => {
    const event = await tx.event.findFirst({ where: { id: key.id, organizerId: owner(user) },
      include: { category: true, tiers: true } });
    if (!event) notFound();
    if (!isEditable(event.status) || event.version !== key.version || event.startsAt <= new Date() ||
        event.category.archivedAt || !event.tiers.length) return false;
    await tx.event.update({ where: { id: key.id }, data: {
      status: "SUBMITTED", version: { increment: 1 }, reason: null, decisionById: null,
    } });
    return true;
  });
  redirect(editUrl(key.id) + (ok ? "?status=submitted" : "?status=conflict"));
}

const actionFields = updateKey.extend({
  decision: z.enum(["PUBLISHED", "REJECTED", "PAUSED", "DRAFT", "CANCELLED"]), reason: reasonField,
});
const transitions: Record<string, readonly string[]> = {
  SUBMITTED: ["PUBLISHED", "REJECTED"], PUBLISHED: ["PAUSED", "DRAFT", "CANCELLED"],
  PAUSED: ["PUBLISHED", "DRAFT", "CANCELLED"],
};

export async function moderateEvent(form: FormData) {
  const key = actionFields.safeParse(Object.fromEntries(form)).data;
  if (!key) redirect("/admin/events?status=invalid");
  const ok = await mutation(form, async (tx, user) => {
    if (user.role !== "ADMIN") redirect("/account?status=forbidden");
    const now = await lockEvent(tx, key.id);
    const event = await tx.event.findUnique({ where: { id: key.id }, include: {
      category: true, organizer: { include: { user: true } },
    } });
    if (!event) notFound();
    if (event.version !== key.version || !transitions[event.status]?.includes(key.decision)) return false;
    if (key.decision === "DRAFT" && await tx.booking.count({ where: { eventId: key.id } })) return false;
    if (key.decision === "PUBLISHED" && (event.startsAt <= new Date() || event.category.archivedAt ||
        event.organizer.status !== "APPROVED" || event.organizer.user.status !== "ACTIVE" ||
        event.organizer.user.role !== "ORGANIZER")) return false;
    await tx.event.update({ where: { id: key.id }, data: {
      status: key.decision, reason: key.reason, decisionById: user.id, version: { increment: 1 },
    } });
    if (key.decision === "CANCELLED") await cancelEventBookings(tx, key.id, now);
    await tx.auditLog.create({ data: {
      actorId: user.id, targetId: key.id, action: "EVENT_" + key.decision, reason: key.reason,
    } });
    return true;
  });
  redirect(adminUrl(key.id) + (ok ? "?status=saved" : "?status=conflict"));
}

export async function uploadBanner(form: FormData) {
  const key = updateKey.safeParse(Object.fromEntries(form)).data;
  if (!key) notFound();
  const path = editUrl(key.id);
  const alt = z.string().trim().min(3).max(160).safeParse(form.get("alt")).data;
  const file = form.get("banner");
  if (!alt || !(file instanceof File)) redirect(path + "?status=media");
  const eligible = await mutation(form, async (tx, user) => {
    const event = await tx.event.findFirst({ where: { id: key.id, organizerId: owner(user) } });
    if (!event) notFound();
    return isEditable(event.status) && event.version === key.version;
  });
  if (!eligible) redirect(path + "?status=conflict");
  const asset = await storeBanner(file).catch(() => null);
  if (!asset) redirect(path + "?status=media");
  let old: string | null | false;
  try {
    old = await mutation(form, async (tx, user) => {
      const event = await tx.event.findFirst({ where: { id: key.id, organizerId: owner(user) }, include: { banner: true } });
      if (!event || !isEditable(event.status) || event.version !== key.version) return false;
      await tx.eventImage.upsert({
        where: { eventId: key.id }, create: { eventId: key.id, ...asset, alt }, update: { ...asset, alt },
      });
      await tx.event.update({ where: { id: key.id }, data: { version: { increment: 1 } } });
      return event.banner?.publicId ?? null;
    });
  } catch (error) {
    // A failed response after commit can be ambiguous. Check the mapping before cleanup.
    const linked = await database().eventImage.findUnique({ where: { publicId: asset.publicId } }).catch(() => undefined);
    if (linked === null) await removeBanner(asset.publicId);
    throw error;
  }
  if (old === false) {
    await removeBanner(asset.publicId);
    redirect(path + "?status=conflict");
  }
  if (old) await removeBanner(old);
  redirect(path + "?status=saved");
}

export async function deleteBanner(form: FormData) {
  const key = updateKey.safeParse(Object.fromEntries(form)).data;
  if (!key) notFound();
  const old = await mutation(form, async (tx, user) => {
    const event = await tx.event.findFirst({ where: { id: key.id, organizerId: owner(user) }, include: { banner: true } });
    if (!event) notFound();
    if (!event.banner || !isEditable(event.status) || event.version !== key.version) return null;
    await tx.eventImage.delete({ where: { eventId: key.id } });
    await tx.event.update({ where: { id: key.id }, data: { version: { increment: 1 } } });
    return event.banner.publicId;
  });
  if (old) await removeBanner(old);
  redirect(editUrl(key.id) + (old ? "?status=saved" : "?status=conflict"));
}

const message = z.string().trim().min(10).max(2000);
export async function contact(form: FormData) {
  const ip = await originGuard();
  const data = z.object({ replyEmail: emailField, subject: z.string().trim().min(3).max(120), body: message })
    .safeParse(Object.fromEntries(form)).data;
  if (!data) redirect("/contact?status=invalid");
  if (!await allowed("contact/" + ip, 10, 60)) redirect("/contact?status=limited");
  await database().eventReport.create({ data });
  redirect("/contact?status=sent");
}

export async function reportEvent(form: FormData) {
  const data = z.object({ id: uuid, body: message }).safeParse(Object.fromEntries(form)).data;
  if (!data) redirect("/explore");
  const ip = await originGuard();
  if (!await allowed("catalog-report/" + ip, 40, 60)) redirect("/explore?status=limited");
  const slug = await mutation(form, async (tx, user) => {
    const event = await tx.event.findFirst({ where: { id: data.id, ...visibleEvent } });
    if (!event) notFound();
    const existing = await tx.eventReport.findFirst({ where: { eventId: event.id, userId: user.id, status: { not: "RESOLVED" } } });
    if (!existing) await tx.eventReport.create({
      data: { eventId: event.id, userId: user.id, subject: "Event report", body: data.body },
    });
    return event.slug;
  });
  redirect("/events/" + slug + "?status=reported");
}
