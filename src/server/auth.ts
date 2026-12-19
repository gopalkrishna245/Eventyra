import "server-only";
import { randomUUID } from "node:crypto";
import { cache } from "react";
import { getServerSession, type NextAuthOptions } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { cookies } from "next/headers";
import { database } from "./db";
import { allowed, appOrigin, emailField, passwordMatches, requestIp, setting } from "./identity";
import { mfaStep } from "./mfa";

export function authOptions(): NextAuthOptions {
  const secret = setting("NEXTAUTH_SECRET");
  if (secret.length < 32) throw new Error("NEXTAUTH_SECRET is too short.");
  return {
    secret, useSecureCookies: appOrigin().startsWith("https:"),
    session: { strategy: "jwt", maxAge: 8 * 3600 },
    pages: { signIn: "/login" },
    providers: [Credentials({
      credentials: { email: {}, password: {}, code: {} },
      async authorize(fields, req) {
        const email = emailField.safeParse(fields?.email);
        const password = fields?.password;
        if (!email.success || !password || password.length > 128) return null;
        if (!await allowed("login-ip/" + requestIp(req.headers ?? {}), 100, 15) ||
            !await allowed("login/" + email.data, 5, 15)) return null;
        const db = database();
        const user = await db.user.findUnique({ where: { email: email.data } });
        if (!await passwordMatches(user?.passwordHash, password) || !user || user.status !== "ACTIVE") return null;
        if (user.role === "ADMIN") {
          if (!user.verifiedAt || !user.mfaSecret) return null;
          const step = mfaStep(user.mfaSecret, user.id, fields?.code ?? "");
          if (step === null) return null;
          const update = await db.user.updateMany({
            where: { id: user.id, role: "ADMIN", status: "ACTIVE", sessionVersion: user.sessionVersion,
              lastMfaStep: { lt: step } }, data: { lastMfaStep: step },
          });
          if (!update.count) return null;
        }
        return { id: user.id, sessionVersion: user.sessionVersion };
      },
    })],
    callbacks: {
      async jwt({ token, user }) {
        if (user) {
          token.sessionVersion = user.sessionVersion;
          token.sessionNonce = randomUUID();
        }
        return token;
      },
      async session({ session, token }) {
        session.identity = typeof token.sub === "string" && typeof token.sessionVersion === "number" && typeof token.sessionNonce === "string"
          ? { id: token.sub, version: token.sessionVersion, nonce: token.sessionNonce } : undefined;
        return session;
      },
      async redirect({ url }) {
        try {
          const destination = new URL(url, appOrigin());
          if (destination.origin === appOrigin()) return destination.href;
        } catch { /* Use the account landing page. */ }
        return appOrigin() + "/account";
      },
    },
  };
}

export const currentIdentity = cache(async function () {
  await cookies();
  return (await getServerSession(authOptions()))?.identity;
});

export const currentUser = cache(async function () {
  const identity = await currentIdentity();
  if (!identity) return null;
  return database().user.findFirst({
    where: { id: identity.id, sessionVersion: identity.version, status: "ACTIVE" },
    select: { id: true, name: true, email: true, verifiedAt: true, role: true },
  });
});
