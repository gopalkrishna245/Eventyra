"use server";

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { currentIdentity } from "@/server/auth";
import { database } from "@/server/db";
import {
  allowed, appOrigin, consumeAccountLink, emailField, hashPassword, identityWrite,
  nameField, passwordField, requestIp, sendAccountLink,
} from "@/server/identity";
import type { Prisma } from "@/generated/prisma/client";
import { validSessionCsrf } from "@/server/payment-http";

async function checkOrigin() {
  const request = await headers();
  if (request.get("origin") !== appOrigin()) redirect("/login?status=forbidden");
  return requestIp(request);
}

async function requestLink(email: string, purpose: "VERIFY" | "RESET", ip: string) {
  if (!await allowed("mail-ip/" + ip, 30, 60) || !await allowed("mail/" + email, 3, 60)) return;
  const user = await database().user.findUnique({ where: { email }, select: { id: true } });
  if (user) {
    after(async () => {
      try { await sendAccountLink(user.id, purpose); }
      catch { console.error("Eventyra account email could not be submitted."); }
    });
  }
}

export async function register(form: FormData) {
  const ip = await checkOrigin();
  const result = z.object({ email: emailField, name: nameField, password: passwordField })
    .safeParse(Object.fromEntries(form));
  if (!result.success) redirect("/register?status=invalid");
  if (await allowed("register/" + ip, 30, 60)) {
    const { email, name, password } = result.data;
    const passwordHash = await hashPassword(password);
    const created = await database().$executeRaw`
      INSERT INTO eventora.users (id, email, name, "passwordHash", "updatedAt")
      VALUES (${randomUUID()}::uuid, ${email}, ${name}, ${passwordHash}, CURRENT_TIMESTAMP)
      ON CONFLICT (email) DO NOTHING`;
    // Existing unverified accounts keep their own credentials and can request another link.
    if (created) await requestLink(email, "VERIFY", ip);
  }
  redirect("/verify-email?status=sent");
}

export async function resend(form: FormData) {
  const ip = await checkOrigin();
  const email = emailField.safeParse(form.get("email"));
  if (email.success) await requestLink(email.data, "VERIFY", ip);
  redirect("/verify-email?status=sent");
}

export async function forgot(form: FormData) {
  const ip = await checkOrigin();
  const email = emailField.safeParse(form.get("email"));
  if (email.success) await requestLink(email.data, "RESET", ip);
  redirect("/forgot-password?status=sent");
}

const tokenField = z.string().regex(/^[a-f0-9]{64}$/);

export async function verifyLink(form: FormData) {
  const ip = await checkOrigin();
  const token = tokenField.safeParse(form.get("token"));
  const password = passwordField.safeParse(form.get("password"));
  if (!token.success || !password.success || !await allowed("verify/" + ip, 60, 15) ||
      !await consumeAccountLink(token.data, "VERIFY", password.data)) redirect("/verify-email?status=expired");
  redirect("/login?status=verified");
}

export async function resetPassword(form: FormData) {
  const ip = await checkOrigin();
  const token = tokenField.safeParse(form.get("token"));
  const password = passwordField.safeParse(form.get("password"));
  if (!token.success || !password.success || !await allowed("reset/" + ip, 30, 15) ||
      !await consumeAccountLink(token.data, "RESET", await hashPassword(password.data))) {
    redirect("/forgot-password?status=expired");
  }
  redirect("/login?status=reset");
}

async function authenticatedWrite<T>(
  form: FormData, admin: boolean, work: (tx: Prisma.TransactionClient, actorId: string) => Promise<T>,
) {
  await checkOrigin();
  const identity = await currentIdentity();
  if (!identity) redirect("/login");
  if (!validSessionCsrf(identity, form.get("_csrf"))) redirect("/account?status=forbidden");
  return identityWrite(async (tx) => {
    const actor = await tx.user.findFirst({ where: {
      id: identity.id, sessionVersion: identity.version, status: "ACTIVE", verifiedAt: { not: null },
      ...(admin ? { role: "ADMIN" } : { role: "CUSTOMER" }),
    }, select: { id: true } });
    if (!actor) redirect("/account?status=forbidden");
    return work(tx, actor.id);
  });
}

export async function applyOrganizer(form: FormData) {
  const input = z.object({ businessName: nameField, contact: emailField }).safeParse(Object.fromEntries(form));
  if (!input.success) redirect("/account/organizer-application?status=invalid");
  const saved = await authenticatedWrite(form, false, async (tx, userId) => {
    const record = await tx.organizerProfile.findUnique({ where: { userId } });
    if (!record) await tx.organizerProfile.create({ data: { ...input.data, userId } });
    else if (record.status === "REJECTED") await tx.organizerProfile.update({
      where: { userId }, data: { ...input.data, status: "PENDING", reason: null,
        decisionById: null, version: { increment: 1 } },
    });
    else return false;
    return true;
  });
  redirect("/account/organizer-application?status=" + (saved ? "saved" : "conflict"));
}

const reasonField = z.string().trim().min(3).max(500);

export async function decideApplication(form: FormData) {
  const parsed = z.object({ id: z.uuid(), version: z.coerce.number().int().nonnegative(),
    decision: z.enum(["APPROVED", "REJECTED", "REVOKED"]), reason: reasonField,
  }).safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect("/admin/organizers?status=invalid");
  const { id, version, decision, reason } = parsed.data;
  const saved = await authenticatedWrite(form, true, async (tx, actorId) => {
    const candidate = await tx.organizerProfile.findUnique({ where: { id }, include: { user: true } });
    const required = decision === "REVOKED" ? "APPROVED" : "PENDING";
    if (!candidate || candidate.version !== version || candidate.status !== required ||
        candidate.userId === actorId || candidate.user.role === "ADMIN" ||
        (decision === "APPROVED" && (candidate.user.status !== "ACTIVE" || !candidate.user.verifiedAt))) return false;
    await tx.organizerProfile.update({ where: { id }, data: {
      status: decision, reason, decisionById: actorId, version: { increment: 1 },
    } });
    await tx.user.update({ where: { id: candidate.userId }, data: {
      role: decision === "APPROVED" ? "ORGANIZER" : "CUSTOMER", sessionVersion: { increment: 1 },
    } });
    await tx.auditLog.create({ data: { actorId, targetId: id, action: "ORGANIZER_" + decision, reason } });
    return true;
  });
  redirect("/admin/organizers?status=" + (saved ? "saved" : "conflict"));
}

export async function changeUserStatus(form: FormData) {
  const parsed = z.object({ id: z.uuid(), version: z.coerce.number().int().nonnegative(),
    status: z.enum(["ACTIVE", "SUSPENDED"]), reason: reasonField,
  }).safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect("/admin/users?status=invalid");
  const { id, version, status, reason } = parsed.data;
  const saved = await authenticatedWrite(form, true, async (tx, actorId) => {
    const target = await tx.user.findUnique({ where: { id } });
    if (!target || id === actorId || target.sessionVersion !== version || target.status === status) return false;
    if (status === "SUSPENDED" && target.role === "ADMIN" &&
        await tx.user.count({ where: { role: "ADMIN", status: "ACTIVE", id: { not: id } } }) === 0) return false;
    await tx.user.update({ where: { id }, data: { status, sessionVersion: { increment: 1 } } });
    if (status === "SUSPENDED") await tx.accountToken.updateMany({
      where: { userId: id, consumedAt: null }, data: { consumedAt: new Date() },
    });
    await tx.auditLog.create({ data: { actorId, targetId: id, action: "USER_" + status, reason } });
    return true;
  });
  redirect("/admin/users?status=" + (saved ? "saved" : "conflict"));
}
