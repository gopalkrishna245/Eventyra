import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { database } from "../../src/server/db";
import { identityWrite } from "../../src/server/identity";
import { admit, cancelEventBookings, cancelFree, confirmFree, lockEvent } from "../../src/server/admission";
import { termsVersion } from "../../src/lib/admission";

const [eventId, tierId, organizerId, operatorId, ...buyers] = process.argv.slice(2);
const db = database();
async function run() {
  const requests = buyers.map((userId) => ({ userId, input: {
    eventId, requestKey: randomUUID(), version: 0, terms: termsVersion as typeof termsVersion, guests: [{ tierId, name: "Concurrent guest" }],
  } }));
  const started = performance.now();
  const timings: number[] = [];
  const results = await Promise.all(requests.map(async ({ userId, input }) => {
    const before = performance.now();
    const result = await identityWrite((tx) => confirmFree(tx, userId, input));
    timings.push(performance.now() - before);
    return result;
  }));
  const durationMs = performance.now() - started;
  timings.sort((a,b) => a-b);
  console.log(JSON.stringify({ requests: requests.length, durationMs: Math.round(durationMs),
    p95Ms: Math.round(timings[Math.ceil(timings.length * 0.95)-1]), confirmed: results.filter((result) => result.id).length }));
  assert.ok(durationMs < 15000, "Concurrent reservation test exceeded local 15 second batch budget.");
  const winners = results.filter((result) => result.id);
  assert.equal(winners.length, 10);
  assert.equal(results.filter((result) => result.error === "soldout").length, requests.length - 10);
  const firstIndex = results.findIndex((result) => result.id);
  const winner = requests[firstIndex];
  const repeated = await identityWrite((tx) => confirmFree(tx, winner.userId, winner.input));
  assert.equal(repeated.id, results[firstIndex].id);
  const altered = await identityWrite((tx) => confirmFree(tx, winner.userId, {
    ...winner.input, guests: [{ tierId, name: "Changed guest" }],
  }));
  assert.equal(altered.error, "conflict");
  const target = await db.digitalTicket.findFirstOrThrow({ where: { guest: { bookingItem: { bookingId: repeated.id } } } });
  const scans = await Promise.all(Array.from({ length: 8 }, () =>
    identityWrite((tx) => admit(tx, eventId, organizerId, operatorId, { id: target.id }))));
  assert.equal(scans.filter((scan) => scan.status === "admitted").length, 1);
  assert.equal(scans.filter((scan) => scan.status === "duplicate").length, 7);
  assert.equal(await identityWrite((tx) => cancelFree(tx, winner.userId, repeated.id!)), "closed");
  assert.equal(await db.digitalTicket.count({ where: { guest: { bookingItem: { booking: { eventId } } } } }), 10);
  await identityWrite(async (tx) => {
    const now = await lockEvent(tx, eventId);
    await tx.event.update({ where: { id: eventId }, data: { status: "CANCELLED", version: { increment: 1 } } });
    await cancelEventBookings(tx, eventId, now);
  });
  assert.equal(await db.booking.count({ where: { eventId, status: "CANCELLED" } }), 10);
  assert.equal(await db.digitalTicket.count({ where: { voidedAt: { not: null }, guest: { bookingItem: { booking: { eventId } } } } }), 9);
  console.log("Concurrent booking, idempotency and admission assertions passed.");
}
run().finally(() => db.$disconnect()).catch((error) => { console.error(error.message); process.exitCode = 1; });
