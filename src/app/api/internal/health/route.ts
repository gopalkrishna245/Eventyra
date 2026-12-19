import { database } from "@/server/db";
import { cronAuthorized } from "@/server/payment-http";

export async function GET(request: Request) {
  if (!cronAuthorized(request)) return new Response(null, { status: 401 });
  const start = performance.now();
  try {
    const db = database();
    const overdue = new Date(Date.now() - 5 * 60_000);
    const now = new Date();
    const [dbStatus, overdueMail, failedMail, expiredHolds, pendingRefunds, failedRefunds, reviewOrders, webhookReviews, overdueWebhooks] = await Promise.all([
      db.$queryRaw<{ timezone: string }[]>`SELECT current_setting('TimeZone') AS timezone`,
      db.outboxJob.count({ where: { state: "PENDING", nextRunAt: { lt: overdue }, OR: [{ leaseUntil: null }, { leaseUntil: { lt: now } }] } }),
      db.outboxJob.count({ where: { state: "FAILED" } }),
      db.booking.count({ where: { status: "HELD", expiresAt: { lt: overdue } } }),
      db.refund.count({ where: { status: "PENDING", nextCheckAt: { lt: overdue } } }),
      db.refund.count({ where: { status: "FAILED" } }),
      db.paymentOrder.count({ where: { status: "REVIEW" } }),
      db.webhookReceipt.count({ where: { state: "REVIEW" } }),
      db.webhookReceipt.count({ where: { state: "PENDING", nextCheckAt: { lt: overdue } } }),
    ]);
    const queue = { overdueMail, failedMail, expiredHolds, pendingRefunds, failedRefunds, reviewOrders, webhookReviews, overdueWebhooks };
    const healthy = ["UTC", "Etc/UTC"].includes(dbStatus[0]?.timezone) && Object.values(queue).every((count) => count === 0);
    return Response.json({ healthy, databaseMs: Math.round(performance.now() - start), queue }, {
      status: healthy ? 200 : 503, headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return Response.json({ healthy: false, database: "unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
