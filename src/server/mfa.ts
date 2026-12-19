import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { TOTP, Secret } from "otpauth";
import { setting } from "./identity";

function key() {
  const value = Buffer.from(setting("ADMIN_MFA_KEY"), "base64");
  if (value.length !== 32) throw new Error("ADMIN_MFA_KEY requires 32 bytes.");
  return value;
}

export function encryptMfa(secret: string, userId: string) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), nonce);
  cipher.setAAD(Buffer.from(userId));
  const data = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  return Buffer.concat([nonce, cipher.getAuthTag(), data]).toString("base64");
}

export function mfaStep(encrypted: string, userId: string, token: string) {
  if (!/^\d{6}$/.test(token)) return null;
  const payload = Buffer.from(encrypted, "base64");
  const cipher = createDecipheriv("aes-256-gcm", key(), payload.subarray(0, 12));
  cipher.setAAD(Buffer.from(userId));
  cipher.setAuthTag(payload.subarray(12, 28));
  const secret = Buffer.concat([cipher.update(payload.subarray(28)), cipher.final()]).toString("utf8");
  const totp = new TOTP({ secret: Secret.fromBase32(secret) });
  const timestamp = Date.now();
  const delta = totp.validate({ token, timestamp, window: 1 });
  return delta === null ? null : Math.floor(timestamp / 30_000) + delta;
}
