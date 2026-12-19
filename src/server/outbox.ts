import "server-only";
import { randomUUID } from "node:crypto";
import { database } from "./db";
import { appOrigin, setting } from "./identity";

export async function drainBookingMail() {
  const db = database();
  const apiKey = setting("RESEND_API_KEY");
  const from = setting("EMAIL_FROM");
  const origin = appOrigin();
  const lease = randomUUID();
  await db.$executeRaw`UPDATE eventora.outbox_jobs SET state = 'FAILED', "lastErrorCode" = 'LEASE_EXHAUSTED',
    "leaseUntil" = NULL, "leaseToken" = NULL
    WHERE state = 'PENDING' AND attempts >= 5 AND ("leaseUntil" IS NULL OR "leaseUntil" < clock_timestamp())`;
  const jobs = await db.$queryRaw<{ id: string; userId: string; bookingId: string; kind: string; businessKey: string; attempts: number }[]>`
    WITH queue AS (
      SELECT id FROM eventora.outbox_jobs
      WHERE state = 'PENDING' AND attempts < 5 AND "nextRunAt" <= clock_timestamp()
        AND ("leaseUntil" IS NULL OR "leaseUntil" < clock_timestamp())
      ORDER BY "nextRunAt", id LIMIT 8 FOR UPDATE SKIP LOCKED
    )
    UPDATE eventora.outbox_jobs j SET "leaseUntil" = clock_timestamp() + interval '2 minutes',
      "leaseToken" = ${lease}, attempts = attempts + 1 FROM queue WHERE j.id = queue.id
    RETURNING j.id, j."userId", j."bookingId", j.kind, j."businessKey", j.attempts`;
  for (const job of jobs) {
    try {
      const booking = await db.booking.findFirst({ where: { id: job.bookingId, userId: job.userId }, include: { user: true, event: true } });
      if (booking?.user.bookingEmails && booking.user.status === "ACTIVE" &&
          (job.kind === "CANCELLED" || booking.status === "CONFIRMED")) {
        const subject = job.kind === "CONFIRMED" ? "Booking confirmed" : "Booking cancelled";
        const response = await fetch("https://api.resend.com/emails", {
          method: "POST", signal: AbortSignal.timeout(5000), cache: "no-store",
          headers: { authorization: "Bearer " + apiKey, "content-type": "application/json", "Idempotency-Key": job.businessKey },
          body: JSON.stringify({ from, to: [booking.user.email], subject: "Eventyra · " + subject,
            text: subject + " for " + booking.event.title + ". View status securely: " + origin + "/account/bookings/" + booking.id }),
        });
        if (!response.ok) throw new Error("Provider failed");
      }
      await db.outboxJob.updateMany({ where: { id: job.id, leaseToken: lease }, data: {
        state: "DONE", leaseUntil: null, leaseToken: null, lastErrorCode: null,
      } });
    } catch {
      await db.outboxJob.updateMany({ where: { id: job.id, leaseToken: lease }, data: {
        state: job.attempts >= 5 ? "FAILED" : "PENDING", leaseToken: null, leaseUntil: null,
        nextRunAt: new Date(Date.now() + 60_000 * 2 ** job.attempts), lastErrorCode: "MAIL_DELIVERY",
      } });
    }
  }
  return jobs.length;
}
