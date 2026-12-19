import "server-only";
import { database } from "./db";
import { currentUser } from "./auth";
import type { Prisma } from "@/generated/prisma/client";

export async function eligibleReview(tx: Prisma.TransactionClient | ReturnType<typeof database>, userId: string, eventId: string, now: Date) {
  return Boolean(await tx.checkIn.findFirst({ where: {
    ticket: { guest: { bookingItem: { booking: { userId, eventId, event: { endsAt: { lte: now } } } } } },
  }, select: { id: true } }));
}

export async function eventAccount(eventId: string) {
  const user = await currentUser();
  if (!user?.verifiedAt) return { user, saved: false, review: null, eligible: false };
  const db = database();
  const [saved, review, eligible] = await Promise.all([
    db.wishlist.findUnique({ where: { userId_eventId: { userId: user.id, eventId } }, select: { id: true } }),
    db.review.findUnique({ where: { userId_eventId: { userId: user.id, eventId } }, select: { rating: true, body: true, status: true, reason: true, version: true } }),
    eligibleReview(db, user.id, eventId, new Date()),
  ]);
  return { user, saved: Boolean(saved), review, eligible };
}
