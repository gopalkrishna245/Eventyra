import "server-only";
import { database } from "./db";
import type { reportRange } from "@/lib/reporting";

export type LedgerDay = { day: string; confirmedBookings: number; places: number; admitted: number; gross: number; refunds: number; net: number };

type Row = { day: string; confirmed: bigint; places: bigint; admitted: bigint; gross: bigint; refunds: bigint };

function safeNumber(value: bigint) {
  const number = Number(value);
  if (!Number.isSafeInteger(number)) throw new Error("Reporting total exceeds supported precision.");
  return number;
}

export async function ledger(range: ReturnType<typeof reportRange>, organizerId?: string, eventId?: string) {
  const db = database();
  const scoped = organizerId ?? null;
  const event = eventId ?? null;
  const rows = await db.$queryRaw<Row[]>`
    WITH scoped_events AS (
      SELECT id FROM eventora.events
      WHERE (${scoped}::uuid IS NULL OR "organizerId" = ${scoped}::uuid)
        AND (${event}::uuid IS NULL OR id = ${event}::uuid)
    ), days AS (
      SELECT generate_series(${range.from}::date, ${range.through}::date, interval '1 day')::date AS day
    ), confirmations AS (
      SELECT ("confirmedAt" AT TIME ZONE 'Asia/Kolkata')::date AS day, count(*)::bigint AS confirmed
      FROM eventora.bookings WHERE "eventId" IN (SELECT id FROM scoped_events)
        AND "confirmedAt" >= ${range.start} AND "confirmedAt" < ${range.end} GROUP BY 1
    ), quantities AS (
      SELECT (b."confirmedAt" AT TIME ZONE 'Asia/Kolkata')::date AS day, sum(i.quantity)::bigint AS places
      FROM eventora.booking_items i JOIN eventora.bookings b ON b.id = i."bookingId"
      WHERE b."eventId" IN (SELECT id FROM scoped_events) AND b."confirmedAt" >= ${range.start} AND b."confirmedAt" < ${range.end} GROUP BY 1
    ), admissions AS (
      SELECT (c."scannedAt" AT TIME ZONE 'Asia/Kolkata')::date AS day, count(*)::bigint AS admitted
      FROM eventora.check_ins c JOIN eventora.digital_tickets t ON t.id = c."ticketId"
      JOIN eventora.booking_guests g ON g.id = t."guestId" JOIN eventora.booking_items i ON i.id = g."bookingItemId"
      JOIN eventora.bookings b ON b.id = i."bookingId"
      WHERE b."eventId" IN (SELECT id FROM scoped_events) AND c."scannedAt" >= ${range.start} AND c."scannedAt" < ${range.end} GROUP BY 1
    ), captures AS (
      SELECT (p."capturedAt" AT TIME ZONE 'Asia/Kolkata')::date AS day, sum(p."amountPaise")::bigint AS gross
      FROM eventora.payments p JOIN eventora.payment_orders o ON o.id = p."orderId" JOIN eventora.bookings b ON b.id = o."bookingId"
      WHERE b."eventId" IN (SELECT id FROM scoped_events) AND p.currency = 'INR' AND p.status IN ('CAPTURED','REFUNDED')
        AND p."capturedAt" >= ${range.start} AND p."capturedAt" < ${range.end} GROUP BY 1
    ), refunds AS (
      SELECT (r."completedAt" AT TIME ZONE 'Asia/Kolkata')::date AS day, sum(r."amountPaise")::bigint AS refunds
      FROM eventora.refunds r JOIN eventora.payments p ON p.id = r."paymentId"
      JOIN eventora.payment_orders o ON o.id = p."orderId" JOIN eventora.bookings b ON b.id = o."bookingId"
      WHERE b."eventId" IN (SELECT id FROM scoped_events) AND p.currency = 'INR' AND r.status = 'SUCCEEDED'
        AND r."completedAt" >= ${range.start} AND r."completedAt" < ${range.end} GROUP BY 1
    )
    SELECT to_char(d.day,'YYYY-MM-DD') AS day, coalesce(c.confirmed,0) AS confirmed, coalesce(q.places,0) AS places,
      coalesce(a.admitted,0) AS admitted, coalesce(p.gross,0) AS gross, coalesce(r.refunds,0) AS refunds
    FROM days d LEFT JOIN confirmations c USING(day) LEFT JOIN quantities q USING(day)
      LEFT JOIN admissions a USING(day) LEFT JOIN captures p USING(day) LEFT JOIN refunds r USING(day)
    ORDER BY d.day`;
  return rows.map((row): LedgerDay => ({
    day: row.day, confirmedBookings: safeNumber(row.confirmed), places: safeNumber(row.places),
    admitted: safeNumber(row.admitted), gross: safeNumber(row.gross), refunds: safeNumber(row.refunds),
    net: safeNumber(row.gross - row.refunds),
  }));
}

export function totals(days: LedgerDay[]) {
  return days.reduce((tot, row) => ({
    confirmedBookings: tot.confirmedBookings + row.confirmedBookings, places: tot.places + row.places,
    admitted: tot.admitted + row.admitted, gross: tot.gross + row.gross, refunds: tot.refunds + row.refunds, net: tot.net + row.net,
  }), { confirmedBookings: 0, places: 0, admitted: 0, gross: 0, refunds: 0, net: 0 });
}
