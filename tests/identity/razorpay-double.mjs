import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

const file = process.env.IDENTITY_TEST_INBOX + ".razorpay.json";
const initial = () => ({ orders: [], payments: [], refunds: [], orderPosts: 0, refundPosts: 0, loseOrderResponse: false, loseRefundResponse: false });
const load = () => existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : initial();
const save = (state) => writeFileSync(file, JSON.stringify(state));
const providerId = (prefix) => prefix + "_" + randomUUID().replaceAll("-", "");
const collection = (items) => Response.json({ items, count: items.length });
const missing = () => new Response(null, { status: 404 });

export function razorpayDouble(url, init) {
  const expected = "Basic " + Buffer.from("rzp_test_eventora:test-secret").toString("base64");
  if (new Headers(init?.headers).get("authorization") !== expected) return new Response(null, { status: 401 });
  const state = load();
  const parts = url.pathname.split("/").slice(2);
  const method = init?.method ?? "GET";
  if (parts[0] === "orders" && !parts[1]) {
    if (method === "POST") {
      const input = JSON.parse(init.body);
      state.orderPosts++;
      if (state.orders.some((order) => order.receipt === input.receipt)) { save(state); return new Response(null, { status: 400 }); }
      const order = { id: providerId("order"), amount: input.amount, currency: input.currency, receipt: input.receipt, status: "created" };
      state.orders.push(order);
      const lost = state.loseOrderResponse;
      state.loseOrderResponse = false;
      save(state);
      if (lost) throw new Error("Simulated lost order response");
      return Response.json(order);
    }
    return collection(state.orders.filter((order) => order.receipt === url.searchParams.get("receipt")));
  }
  if (parts[0] === "orders" && parts[2] === "payments") return collection(state.payments.filter((payment) => payment.order_id === parts[1]));
  if (parts[0] === "orders") {
    const order = state.orders.find((item) => item.id === parts[1]);
    return order ? Response.json(order) : missing();
  }
  if (parts[0] === "payments" && parts[2] === "refunds") return collection(state.refunds.filter((refund) => refund.payment_id === parts[1]));
  if (parts[0] === "payments" && parts[2] === "refund" && method === "POST") {
    const input = JSON.parse(init.body);
    const key = new Headers(init.headers).get("x-refund-idempotency");
    if (key !== input.receipt) return new Response(null, { status: 400 });
    state.refundPosts++;
    const existing = state.refunds.find((refund) => refund.receipt === key);
    if (existing) { save(state); return Response.json(existing); }
    const refund = { id: providerId("rfnd"), payment_id: parts[1], amount: input.amount, currency: "INR", status: "pending", receipt: input.receipt };
    state.refunds.push(refund);
    const lost = state.loseRefundResponse;
    state.loseRefundResponse = false;
    save(state);
    if (lost) throw new Error("Simulated lost refund response");
    return Response.json(refund);
  }
  if (parts[0] === "payments") {
    const payment = state.payments.find((item) => item.id === parts[1]);
    return payment ? Response.json(payment) : missing();
  }
  if (parts[0] === "refunds") {
    const refund = state.refunds.find((item) => item.id === parts[1]);
    return refund ? Response.json(refund) : missing();
  }
  return missing();
}
