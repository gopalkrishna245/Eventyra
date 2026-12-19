import "server-only";
import { database } from "./db";
import { reconcilePayment, reconcileRefund, observePayment } from "./payments";
import { listPayments } from "./razorpay";

export async function drainWebhooks() {
  const db = database();
  const rows = await db.webhookReceipt.findMany({ where: { state: "PENDING", nextCheckAt: { lte: new Date() } },
    orderBy: { nextCheckAt: "asc" }, take: 10 });
  for (const row of rows) {
    const lease = new Date(Date.now() + 120_000);
    if (!(await db.webhookReceipt.updateMany({ where: { id: row.id, state: "PENDING", nextCheckAt: row.nextCheckAt },
      data: { nextCheckAt: lease, attempts: { increment: 1 } } })).count) continue;
    try {
      if (row.providerRefundId) await reconcileRefund(row.providerRefundId);
      else if (row.providerPaymentId) {
        const result = await reconcilePayment(row.providerPaymentId, row.providerOrderId ?? undefined);
        if (result === "unknown" || result === "mismatch") throw new Error("Unbound event");
      } else if (row.providerOrderId) {
        const order = await db.paymentOrder.findUnique({ where: { providerOrderId: row.providerOrderId } });
        if (!order) throw new Error("Unknown order");
        const result = await listPayments(row.providerOrderId);
        for (const payment of result.items) await observePayment(payment, row.providerOrderId);
      }
      await db.webhookReceipt.updateMany({ where: { id: row.id, nextCheckAt: lease }, data: { state: "DONE" } });
    } catch {
      await db.webhookReceipt.updateMany({ where: { id: row.id, nextCheckAt: lease }, data: {
        state: row.attempts >= 19 ? "REVIEW" : "PENDING", nextCheckAt: new Date(Date.now() + 60_000),
      } });
    }
  }
  return rows.length;
}
