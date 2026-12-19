import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { currentIdentity, currentUser } from "./auth";
import { allowed, appOrigin, setting } from "./identity";

export function cronAuthorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  const received = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from("Bearer " + (secret ?? ""));
  return Boolean(secret && secret.length >= 32 && received.length === expected.length && timingSafeEqual(received, expected));
}
export async function paymentBuyer(request: Request) {
  if (request.headers.get("origin") !== appOrigin()) return null;
  const identity = await currentIdentity();
  if (!identity || !validSessionCsrf(identity, request.headers.get("x-eventora-csrf"))) return null;
  const user = await currentUser();
  if (!user?.verifiedAt || !await allowed("payment/" + user.id, 30, 5)) return null;
  return user;
}
export function sessionCsrf(identity: { id: string; version: number; nonce: string }) {
  return createHmac("sha256", setting("NEXTAUTH_SECRET")).update(
    JSON.stringify(["session-csrf-v1", identity.id, identity.version, identity.nonce]),
  ).digest("hex");
}
export function validSessionCsrf(identity: { id: string; version: number; nonce: string }, submitted: unknown) {
  return typeof submitted === "string" && /^[a-f0-9]{64}$/.test(submitted) &&
    timingSafeEqual(Buffer.from(submitted, "hex"), Buffer.from(sessionCsrf(identity), "hex"));
}
export async function boundedBody(request: Request, max: number) {
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > max) { await reader.cancel(); throw new Error("Body too large"); }
      chunks.push(value);
    }
    return new Uint8Array(Buffer.concat(chunks));
  } finally { reader.releaseLock(); }
}
