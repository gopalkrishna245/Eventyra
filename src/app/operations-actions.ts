"use server";

import { headers, cookies } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { z } from "zod";
import { currentIdentity } from "@/server/auth";
import { allowed, appOrigin, identityWrite, emailField, nameField } from "@/server/identity";
import { eligibleReview } from "@/server/operations";
import { visibleEvent } from "@/server/catalog";
import type { Prisma } from "@/generated/prisma/client";
import { validSessionCsrf } from "@/server/payment-http";

type Actor = { id: string; organizerId?: string };
async function write<T>(form: FormData, work: (tx: Prisma.TransactionClient, actor: Actor) => Promise<T>, role?: "ADMIN" | "ORGANIZER") {
  if ((await headers()).get("origin") !== appOrigin()) redirect("/account?status=forbidden");
  const identity = await currentIdentity();
  if (!identity) redirect("/login");
  if (!validSessionCsrf(identity, form.get("_csrf"))) redirect("/account?status=forbidden");
  if (!await allowed("operations/" + identity.id, 100, 15)) redirect("/account?status=limited");
  return identityWrite(async (tx) => {
    const user = await tx.user.findFirst({ where: {
      id: identity.id, sessionVersion: identity.version, verifiedAt: { not: null }, status: "ACTIVE",
    }, select: { id: true, role: true, application: { select: { id: true, status: true } } } });
    if (!user || (role && user.role !== role) || (role === "ORGANIZER" && user.application?.status !== "APPROVED")) {
      redirect("/account?status=forbidden");
    }
    return work(tx, { id: user.id, organizerId: user.application?.id });
  });
}

const uuid = z.uuid();
const version = z.string().regex(/^\d{1,9}$/).transform(Number);
const reason = z.string().trim().min(3).max(500);
const change = z.object({ id: uuid, version, reason });

export async function saveWishlist(form: FormData) {
  const data = z.object({ id: uuid, action: z.enum(["save", "remove"]), from: z.enum(["event", "wishlist"]) }).safeParse(Object.fromEntries(form)).data;
  if (!data) redirect("/account/wishlist?status=invalid");
  const slug = await write(form, async (tx, actor) => {
    const event = await tx.event.findFirst({ where: { id: data.id, ...visibleEvent }, select: { slug: true } });
    if (data.action === "save") {
      if (!event) notFound();
      await tx.wishlist.upsert({ where: { userId_eventId: { userId: actor.id, eventId: data.id } },
        create: { userId: actor.id, eventId: data.id }, update: {} });
    } else await tx.wishlist.deleteMany({ where: { userId: actor.id, eventId: data.id } });
    return event?.slug;
  });
  redirect(data.from === "event" && slug ? "/events/" + slug + "?status=wishlist" : "/account/wishlist?status=saved");
}

export async function submitReview(form: FormData) {
  const data = z.object({ id: uuid, rating: z.string().regex(/^[1-5]$/).transform(Number),
    body: z.string().trim().min(10).max(1000), version: version.optional(),
  }).safeParse(Object.fromEntries(form)).data;
  if (!data) redirect("/account/reviews?status=invalid");
  const result = await write(form, async (tx, actor) => {
    const event = await tx.event.findUnique({ where: { id: data.id }, select: { slug: true } });
    if (!event || !await eligibleReview(tx, actor.id, data.id, new Date())) return { saved: false };
    const current = await tx.review.findUnique({ where: { userId_eventId: { userId: actor.id, eventId: data.id } } });
    if (current && current.version !== data.version) return { saved: false, slug: event.slug };
    if (current) {
      await tx.review.update({ where: { id: current.id }, data: { rating: data.rating, body: data.body,
        status: "PENDING", reason: null, moderatorId: null, version: { increment: 1 } } });
    } else {
      await tx.review.create({ data: { userId: actor.id, eventId: data.id, rating: data.rating, body: data.body } });
    }
    return { saved: true, slug: event.slug };
  });
  redirect("/account/reviews?status=" + (result.saved ? "saved" : "conflict"));
}

export async function moderateReview(form: FormData) {
  const data = change.extend({ status: z.enum(["PUBLISHED", "HIDDEN"]) }).safeParse(Object.fromEntries(form)).data;
  if (!data) redirect("/admin/reviews?status=invalid");
  const saved = await write(form, async (tx, actor) => {
    const row = await tx.review.findUnique({ where: { id: data.id } });
    if (!row || row.version !== data.version || row.status === data.status) return false;
    await tx.review.update({ where: { id: row.id }, data: {
      status: data.status, reason: data.reason, moderatorId: actor.id, version: { increment: 1 },
    } });
    await tx.auditLog.create({ data: { actorId: actor.id, action: "REVIEW_" + data.status, targetId: row.id, reason: data.reason } });
    return true;
  }, "ADMIN");
  redirect("/admin/reviews?status=" + (saved ? "saved" : "conflict"));
}

export async function manageCategory(form: FormData) {
  const mode = z.enum(["create", "rename", "archive", "restore"]).safeParse(form.get("mode")).data;
  const name = z.string().trim().min(2).max(80).safeParse(form.get("name")).data;
  const newSlug = (name ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const why = reason.safeParse(form.get("reason")).data;
  if (!mode || !why || ((mode === "create" || mode === "rename") && (!name || !newSlug))) redirect("/admin/categories?status=invalid");
  const key = z.object({ id: uuid, version }).safeParse(Object.fromEntries(form)).data;
  const saved = await write(form, async (tx, actor) => {
    if (mode === "create" || mode === "rename") {
      if (await tx.eventCategory.findFirst({ where: {
        OR: [{ name: { equals: name, mode: "insensitive" } }, { slug: newSlug }], ...(key && { id: { not: key.id } }),
      } })) return false;
    }
    if (mode === "create") {
      const category = await tx.eventCategory.create({ data: { name: name!, slug: newSlug } });
      await tx.auditLog.create({ data: { actorId: actor.id, action: "CATEGORY_CREATE", targetId: category.id, reason: why } });
      return true;
    }
    if (!key) return false;
    const category = await tx.eventCategory.findUnique({ where: { id: key.id } });
    if (!category || key.version !== category.version) return false;
    if (mode === "archive" && (category.archivedAt || await tx.event.count({ where: {
      categoryId: category.id, status: { in: ["SUBMITTED", "PUBLISHED", "PAUSED"] }, endsAt: { gt: new Date() },
    } }))) return false;
    if (mode === "restore" && !category.archivedAt) return false;
    // Keep the original slug stable when renaming a category.
    await tx.eventCategory.update({ where: { id: category.id }, data: {
      ...(mode === "rename" ? { name } : { archivedAt: mode === "archive" ? new Date() : null }),
      version: { increment: 1 },
    } });
    await tx.auditLog.create({ data: { actorId: actor.id, action: "CATEGORY_" + mode.toUpperCase(), targetId: category.id, reason: why } });
    return true;
  }, "ADMIN");
  redirect("/admin/categories?status=" + (saved ? "saved" : "conflict"));
}

export async function resolveReport(form: FormData) {
  const data = change.extend({ state: z.enum(["IN_REVIEW", "ESCALATED", "RESOLVED", "OPEN"]) }).safeParse(Object.fromEntries(form)).data;
  if (!data) redirect("/admin/reports?status=invalid");
  const allowedTransitions: Record<string, string[]> = {
    OPEN: ["IN_REVIEW", "ESCALATED", "RESOLVED"], IN_REVIEW: ["ESCALATED", "RESOLVED", "OPEN"],
    ESCALATED: ["IN_REVIEW", "RESOLVED", "OPEN"], RESOLVED: ["OPEN"],
  };
  const saved = await write(form, async (tx, actor) => {
    const row = await tx.eventReport.findUnique({ where: { id: data.id } });
    if (!row || row.version !== data.version || !allowedTransitions[row.status]?.includes(data.state)) return false;
    await tx.eventReport.update({ where: { id: row.id }, data: {
      status: data.state, assigneeId: data.state === "OPEN" ? null : actor.id, resolution: data.reason,
      resolvedAt: data.state === "RESOLVED" ? new Date() : null, version: { increment: 1 },
    } });
    await tx.auditLog.create({ data: { actorId: actor.id, action: "REPORT_" + data.state, targetId: row.id, reason: data.reason } });
    return true;
  }, "ADMIN");
  redirect("/admin/reports/" + data.id + "?status=" + (saved ? "saved" : "conflict"));
}

export async function updateOrganizerSettings(form: FormData) {
  const contact = emailField.safeParse(form.get("contact")).data;
  if (!contact) redirect("/organizer/settings?status=invalid");
  await write(form, async (tx, actor) => {
    await tx.organizerProfile.update({ where: { id: actor.organizerId! }, data: { contact, version: { increment: 1 } } });
    await tx.user.update({ where: { id: actor.id }, data: { bookingEmails: form.get("bookingEmails") === "on" } });
    await tx.auditLog.create({ data: { actorId: actor.id, targetId: actor.organizerId!, action: "ORGANIZER_CONTACT_UPDATED", reason: "Owner settings update" } });
  }, "ORGANIZER");
  redirect("/organizer/settings?status=saved");
}

export async function updateAccountSettings(form: FormData) {
  const parsed = z.object({ name: nameField, theme: z.enum(["SYSTEM", "LIGHT", "DARK"]) }).safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect("/account/profile?status=invalid");
  const settings = parsed.data;
  await write(form, (tx, actor) => tx.user.update({ where: { id: actor.id }, data: {
    name: settings.name, theme: settings.theme, bookingEmails: form.get("bookingEmails") === "on",
  } }));
  (await cookies()).set("eventora-theme", settings.theme.toLowerCase(), { sameSite: "lax", path: "/", maxAge: 31_536_000, secure: appOrigin().startsWith("https:") });
  redirect("/account/profile?status=saved");
}
