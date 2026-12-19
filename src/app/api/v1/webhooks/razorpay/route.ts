import { createHash } from "node:crypto";
import { z } from "zod";
import { database } from "@/server/db";
import { boundedBody } from "@/server/payment-http";
import { signatureMatches } from "@/server/razorpay";

const id = z.string().max(100);
const entity = z.object({ id, order_id: id.nullish(), payment_id: id.nullish() });
const body = z.object({ event: z.string(), payload: z.object({
  payment: z.object({ entity }).optional(), order: z.object({ entity }).optional(), refund: z.object({ entity }).optional(),
}) });

export async function POST(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return new Response(null, { status: 415 });
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const eventId = request.headers.get("x-razorpay-event-id");
  const signature = request.headers.get("x-razorpay-signature") ?? "";
  if (!secret || process.env.VERCEL_ENV === "production") return new Response(null, { status: 503 });
  if (!eventId || !/^[A-Za-z0-9_-]{1,150}$/.test(eventId)) return new Response(null, { status: 400 });
  let raw: Uint8Array;
  try { raw = await boundedBody(request, 256_000); }
  catch { return new Response(null, { status: 413 }); }
  if (!signatureMatches(secret, raw, signature) &&
      !(process.env.RAZORPAY_WEBHOOK_PREVIOUS_SECRET && signatureMatches(process.env.RAZORPAY_WEBHOOK_PREVIOUS_SECRET, raw, signature))) {
    return new Response(null, { status: 401 });
  }
  let input;
  try { input = body.parse(JSON.parse(new TextDecoder().decode(raw))); }
  catch { return new Response(null, { status: 400 }); }
  const payment = input.payload.payment?.entity;
  const refund = input.payload.refund?.entity;
  const order = input.payload.order?.entity;
  const valid = (value: string | null | undefined, prefix: string) => value && new RegExp("^" + prefix + "_[A-Za-z0-9]{1,80}$").test(value) ? value : undefined;
  const providerPaymentId = valid(payment?.id ?? refund?.payment_id, "pay");
  const providerOrderId = valid(payment?.order_id ?? order?.id, "order");
  const providerRefundId = valid(refund?.id, "rfnd");
  const digest = createHash("sha256").update(raw).digest("hex");
  try {
    const db = database();
    const stored = await db.webhookReceipt.upsert({ where: { eventIdExternal: eventId }, create: {
      eventIdExternal: eventId, payloadDigest: digest, providerPaymentId, providerOrderId, providerRefundId,
      state: providerPaymentId || providerOrderId || providerRefundId ? "PENDING" : "DONE",
    }, update: {} });
    if (stored.payloadDigest !== digest) return new Response(null, { status: 409 });
    return new Response(null, { status: 204 });
  } catch { return new Response(null, { status: 503 }); }
}
