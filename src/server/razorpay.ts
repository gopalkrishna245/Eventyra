import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

const orderId = z.string().regex(/^order_[A-Za-z0-9]{1,80}$/);
const paymentId = z.string().regex(/^pay_[A-Za-z0-9]{1,80}$/);
const refundId = z.string().regex(/^rfnd_[A-Za-z0-9]{1,80}$/);
export const orderShape = z.object({ id: orderId, amount: z.number().int().positive(), currency: z.string(), receipt: z.string(), status: z.string() });
export const paymentShape = z.object({ id: paymentId, order_id: orderId, amount: z.number().int().positive(), currency: z.string(),
  status: z.enum(["created", "authorized", "captured", "refunded", "failed"]), captured: z.boolean().optional(), amount_refunded: z.number().int().nonnegative().optional() });
export const refundShape = z.object({ id: refundId, payment_id: paymentId, amount: z.number().int().positive(),
  currency: z.string(), status: z.enum(["pending", "processed", "failed"]), receipt: z.string().nullable().optional() });
const collection = <T extends z.ZodType>(schema: T) => z.object({ items: z.array(schema) });

export function razorpayConfig() {
  const key = process.env.RAZORPAY_KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!key || !/^rzp_test_[A-Za-z0-9]+$/.test(key) || !secret || process.env.VERCEL_ENV === "production") {
    throw new Error("Razorpay TEST credentials required in an isolated environment.");
  }
  return { key, secret };
}

export function paidEnabled() {
  if (process.env.PAYMENTS_ENABLED !== "true") return false;
  try { razorpayConfig(); return true; } catch { return false; }
}

export function signatureMatches(secret: string, data: string | Uint8Array, signature: string) {
  if (!/^[a-fA-F0-9]{64}$/.test(signature)) return false;
  const expected = createHmac("sha256", secret).update(data).digest();
  return timingSafeEqual(expected, Buffer.from(signature, "hex"));
}

export function verifyCallback(order: string, payment: string, signature: string) {
  return orderId.safeParse(order).success && paymentId.safeParse(payment).success &&
    signatureMatches(razorpayConfig().secret, order + "|" + payment, signature);
}

async function call<T extends z.ZodType>(path: string, schema: T, body?: object, extra?: Record<string, string>) {
  const { key, secret } = razorpayConfig();
  const response = await fetch("https://api.razorpay.com/v1/" + path, {
    method: body ? "POST" : "GET", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(6000),
    headers: { Authorization: "Basic " + Buffer.from(key + ":" + secret).toString("base64"), "Content-Type": "application/json", ...extra },
    ...(body && { body: JSON.stringify(body) }),
  });
  if (!response.ok) throw new Error("Payment provider request failed.");
  return schema.parse(await response.json());
}
export const createOrder = (receipt: string, amount: number) => call("orders", orderShape, { receipt, amount, currency: "INR", partial_payment: false });
export const findOrders = (receipt: string) => call("orders?" + new URLSearchParams({ receipt, count: "10" }), collection(orderShape));
export const fetchOrder = (id: string) => call("orders/" + orderId.parse(id), orderShape);
export const fetchPayment = (id: string) => call("payments/" + paymentId.parse(id), paymentShape);
export const listPayments = (id: string) => call("orders/" + orderId.parse(id) + "/payments", collection(paymentShape));
export const createRefund = (payment: string, id: string, amount: number) => call("payments/" + paymentId.parse(payment) + "/refund", refundShape,
  { amount, speed: "normal", receipt: id }, { "X-Refund-Idempotency": id });
export const fetchRefund = (id: string) => call("refunds/" + refundId.parse(id), refundShape);
export const listRefunds = (payment: string) => call("payments/" + paymentId.parse(payment) + "/refunds?count=100", collection(refundShape));
