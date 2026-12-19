import "server-only";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";
import { z } from "zod";
import { database } from "./db";
import type { Prisma, TokenPurpose } from "../generated/prisma/client";

export const emailField = z.string().trim().toLowerCase().max(254).pipe(z.email());
export const passwordField = z.string().min(12).max(128);
export const nameField = z.string().trim().min(1).max(100);
const hashOptions = { memoryCost: 19456, timeCost: 2, parallelism: 1 };
export const hashPassword = (password: string) => hash(password, hashOptions);
let dummyHash: Promise<string> | undefined;

export async function passwordMatches(encoded: string | undefined, password: string) {
  return verify(encoded ?? await (dummyHash ??= hashPassword(randomBytes(32).toString("hex"))), password);
}

export function setting(name: string) {
  const value = process.env[name];
  if (!value) throw new Error("Identity configuration is incomplete.");
  return value;
}

export function appOrigin() {
  const url = new URL(setting("NEXTAUTH_URL"));
  if (url.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(url.hostname)) {
    throw new Error("Identity requires HTTPS.");
  }
  return url.origin;
}

export async function allowed(scope: string, limit: number, minutes: number) {
  const window = minutes * 60_000;
  const start = Math.floor(Date.now() / window) * window;
  const key = createHmac("sha256", setting("RATE_LIMIT_SECRET")).update(scope + "/" + start).digest("hex");
  const [row] = await database().$queryRaw<{ count: number }[]>`
    INSERT INTO eventora.rate_limit_buckets (key, count, "expiresAt")
    VALUES (${key}, 1, ${new Date(start + window)})
    ON CONFLICT (key) DO UPDATE SET count = LEAST(eventora.rate_limit_buckets.count + 1, ${limit + 1})
    RETURNING count`;
  return row.count <= limit;
}

export function requestIp(headers: Headers | Record<string, unknown>) {
  // Vercel sets this header at its edge. Other deployments use the shared fallback
  // until their trusted proxy integration is configured.
  if (process.env.VERCEL !== "1") return "local";
  const name = "x-vercel-forwarded-for";
  const value = headers instanceof Headers ? headers.get(name) : headers[name];
  return typeof value === "string" ? value.split(",")[0].trim().slice(0, 64) : "unknown";
}

export async function identityWrite<T>(work: (tx: Prisma.TransactionClient) => Promise<T>) {
  return database().$transaction(async (tx) => {
    // Serialize short identity transitions so suspension, approval and token use cannot disagree.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(73812240)`;
    return work(tx);
  }, { maxWait: 15_000, timeout: 20_000 });
}

const digest = (token: string) => createHash("sha256").update(token).digest("hex");

export async function sendAccountLink(userId: string, purpose: TokenPurpose) {
  const apiKey = setting("RESEND_API_KEY");
  const from = setting("EMAIL_FROM");
  const origin = appOrigin();
  const token = randomBytes(32).toString("hex");
  const email = await identityWrite(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: userId } });
    if (!user || user.status !== "ACTIVE" || (purpose === "VERIFY" && user.verifiedAt)) return null;
    await tx.accountToken.create({ data: {
      userId, purpose, digest: digest(token),
      expiresAt: new Date(Date.now() + (purpose === "VERIFY" ? 1440 : 20) * 60_000),
    } });
    return user.email;
  });
  if (!email) return;
  const verifyEmail = purpose === "VERIFY";
  const url = new URL(verifyEmail ? "/verify-email" : "/reset-password", origin);
  url.searchParams.set("token", token);
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST", cache: "no-store", signal: AbortSignal.timeout(5000),
    headers: { authorization: "Bearer " + apiKey, "content-type": "application/json" },
    body: JSON.stringify({ from, to: [email],
      subject: verifyEmail ? "Verify your Eventyra email" : "Reset your Eventyra password",
      text: "Open this Eventyra link and confirm the request.\n\n" + url.href + "\n\nIgnore this email if you did not request it.",
    }),
  });
  if (!response.ok) throw new Error("Email delivery request failed.");
}

export async function consumeAccountLink(token: string, purpose: TokenPurpose, credential: string) {
  const tokenDigest = digest(token);
  let verifiedHash: string | undefined;
  if (purpose === "VERIFY") {
    const candidate = await database().accountToken.findUnique({
      where: { digest: tokenDigest }, select: { user: { select: { passwordHash: true } } },
    });
    verifiedHash = candidate?.user.passwordHash;
    if (!await passwordMatches(verifiedHash, credential) || !verifiedHash) return false;
  }
  return identityWrite(async (tx) => {
    const record = await tx.accountToken.findUnique({ where: { digest: tokenDigest }, include: { user: true } });
    const now = new Date();
    if (!record || record.purpose !== purpose || record.consumedAt || record.expiresAt <= now ||
        record.user.status !== "ACTIVE" ||
        (purpose === "VERIFY" && (record.user.verifiedAt || record.user.passwordHash !== verifiedHash))) return false;
    await tx.accountToken.updateMany({
      where: { userId: record.userId, ...(purpose === "VERIFY" ? { purpose } : {}), consumedAt: null },
      data: { consumedAt: now },
    });
    await tx.user.update({ where: { id: record.userId },
      data: purpose === "VERIFY" ? { verifiedAt: now } : {
        verifiedAt: record.user.verifiedAt ?? now, passwordHash: credential, sessionVersion: { increment: 1 },
      },
    });
    return true;
  });
}
