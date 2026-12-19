import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { setting } from "./identity";

export const ticketDigest = (token: string) => createHash("sha256").update(token).digest("hex");
export const tokenPattern = /^ev1\.[A-Za-z0-9_-]{43}$/;

function key(version: number) {
  const encoded = version === 1 ? setting("TICKET_KEY") : setting("TICKET_KEY_" + version);
  const bytes = Buffer.from(encoded, "base64");
  if (bytes.length !== 32) throw new Error("Ticket key must be 32 bytes.");
  return bytes;
}
export function newTicket(guestId: string) {
  const keyVersion = Number(process.env.TICKET_KEY_VERSION ?? "1");
  if (!Number.isSafeInteger(keyVersion) || keyVersion < 1) throw new Error("Invalid ticket key version.");
  const token = "ev1." + randomBytes(32).toString("base64url");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(keyVersion), iv);
  cipher.setAAD(Buffer.from(guestId));
  const ciphertext = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return {
    tokenDigest: ticketDigest(token), keyVersion,
    encryptedToken: Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString("base64"),
  };
}

export function revealTicket(ticket: { encryptedToken: string; keyVersion: number; guestId: string }) {
  const stored = Buffer.from(ticket.encryptedToken, "base64");
  const cipher = createDecipheriv("aes-256-gcm", key(ticket.keyVersion), stored.subarray(0, 12));
  cipher.setAAD(Buffer.from(ticket.guestId));
  cipher.setAuthTag(stored.subarray(12, 28));
  return Buffer.concat([cipher.update(stored.subarray(28)), cipher.final()]).toString("utf8");
}
