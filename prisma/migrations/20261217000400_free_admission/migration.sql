-- CreateEnum
CREATE TYPE "eventora"."BookingStatus" AS ENUM ('CONFIRMED', 'CANCELLED');

-- AlterTable
ALTER TABLE "eventora"."users" ADD COLUMN     "bookingEmails" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "eventora"."bookings" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "reference" TEXT NOT NULL,
    "requestKey" UUID NOT NULL,
    "requestHash" TEXT NOT NULL,
    "status" "eventora"."BookingStatus" NOT NULL DEFAULT 'CONFIRMED',
    "totalPaise" INTEGER NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "termsVersion" TEXT NOT NULL,
    "confirmedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cancelledAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bookings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eventora"."booking_items" (
    "id" UUID NOT NULL,
    "bookingId" UUID NOT NULL,
    "ticketTypeId" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPaise" INTEGER NOT NULL DEFAULT 0,
    "tierNameSnapshot" TEXT NOT NULL,

    CONSTRAINT "booking_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eventora"."booking_guests" (
    "id" UUID NOT NULL,
    "bookingItemId" UUID NOT NULL,
    "ordinal" INTEGER NOT NULL,
    "attendeeName" TEXT NOT NULL,

    CONSTRAINT "booking_guests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eventora"."digital_tickets" (
    "id" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "tokenDigest" TEXT NOT NULL,
    "encryptedToken" TEXT NOT NULL,
    "keyVersion" INTEGER NOT NULL DEFAULT 1,
    "voidedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "digital_tickets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eventora"."check_ins" (
    "id" UUID NOT NULL,
    "ticketId" UUID NOT NULL,
    "operatorId" UUID NOT NULL,
    "scannedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "check_ins_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eventora"."notifications" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "bookingId" UUID NOT NULL,
    "dedupeKey" TEXT NOT NULL,
    "readAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eventora"."outbox_jobs" (
    "id" UUID NOT NULL,
    "businessKey" TEXT NOT NULL,
    "userId" UUID NOT NULL,
    "bookingId" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextRunAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leaseUntil" TIMESTAMPTZ(3),
    "leaseToken" TEXT,
    "lastErrorCode" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "outbox_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "bookings_reference_key" ON "eventora"."bookings"("reference");

-- CreateIndex
CREATE INDEX "bookings_eventId_status_idx" ON "eventora"."bookings"("eventId", "status");

-- CreateIndex
CREATE INDEX "bookings_userId_createdAt_idx" ON "eventora"."bookings"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "bookings_userId_requestKey_key" ON "eventora"."bookings"("userId", "requestKey");

-- CreateIndex
CREATE INDEX "booking_items_ticketTypeId_idx" ON "eventora"."booking_items"("ticketTypeId");

-- CreateIndex
CREATE UNIQUE INDEX "booking_items_bookingId_ticketTypeId_key" ON "eventora"."booking_items"("bookingId", "ticketTypeId");

-- CreateIndex
CREATE UNIQUE INDEX "booking_guests_bookingItemId_ordinal_key" ON "eventora"."booking_guests"("bookingItemId", "ordinal");

-- CreateIndex
CREATE UNIQUE INDEX "digital_tickets_guestId_key" ON "eventora"."digital_tickets"("guestId");

-- CreateIndex
CREATE UNIQUE INDEX "digital_tickets_tokenDigest_key" ON "eventora"."digital_tickets"("tokenDigest");

-- CreateIndex
CREATE UNIQUE INDEX "check_ins_ticketId_key" ON "eventora"."check_ins"("ticketId");

-- CreateIndex
CREATE INDEX "check_ins_operatorId_idx" ON "eventora"."check_ins"("operatorId");

-- CreateIndex
CREATE UNIQUE INDEX "notifications_dedupeKey_key" ON "eventora"."notifications"("dedupeKey");

-- CreateIndex
CREATE INDEX "notifications_userId_readAt_createdAt_idx" ON "eventora"."notifications"("userId", "readAt", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "outbox_jobs_businessKey_key" ON "eventora"."outbox_jobs"("businessKey");

-- CreateIndex
CREATE INDEX "outbox_jobs_state_nextRunAt_idx" ON "eventora"."outbox_jobs"("state", "nextRunAt");

-- AddForeignKey
ALTER TABLE "eventora"."bookings" ADD CONSTRAINT "bookings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "eventora"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventora"."bookings" ADD CONSTRAINT "bookings_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "eventora"."events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventora"."booking_items" ADD CONSTRAINT "booking_items_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "eventora"."bookings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventora"."booking_items" ADD CONSTRAINT "booking_items_ticketTypeId_fkey" FOREIGN KEY ("ticketTypeId") REFERENCES "eventora"."ticket_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventora"."booking_guests" ADD CONSTRAINT "booking_guests_bookingItemId_fkey" FOREIGN KEY ("bookingItemId") REFERENCES "eventora"."booking_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventora"."digital_tickets" ADD CONSTRAINT "digital_tickets_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "eventora"."booking_guests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventora"."check_ins" ADD CONSTRAINT "check_ins_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "eventora"."digital_tickets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventora"."check_ins" ADD CONSTRAINT "check_ins_operatorId_fkey" FOREIGN KEY ("operatorId") REFERENCES "eventora"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventora"."notifications" ADD CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "eventora"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE eventora.bookings ADD CONSTRAINT booking_free CHECK ("totalPaise" = 0 AND currency = 'INR');
ALTER TABLE eventora.bookings ADD CONSTRAINT booking_cancel_state CHECK ((status = 'CANCELLED') = ("cancelledAt" IS NOT NULL));
ALTER TABLE eventora.booking_items ADD CONSTRAINT booking_item_free CHECK (quantity BETWEEN 1 AND 6 AND "unitPaise" = 0);
ALTER TABLE eventora.booking_guests ADD CONSTRAINT guest_ordinal CHECK (ordinal BETWEEN 1 AND 6);
REVOKE ALL ON eventora.bookings, eventora.booking_items, eventora.booking_guests,
  eventora.digital_tickets, eventora.check_ins, eventora.notifications, eventora.outbox_jobs FROM PUBLIC;

ALTER TABLE eventora.notifications ADD CONSTRAINT "notifications_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES eventora.bookings(id) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE eventora.outbox_jobs ADD CONSTRAINT "outbox_jobs_userId_fkey" FOREIGN KEY ("userId") REFERENCES eventora.users(id) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE eventora.outbox_jobs ADD CONSTRAINT "outbox_jobs_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES eventora.bookings(id) ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "notifications_bookingId_idx" ON eventora.notifications ("bookingId");
CREATE INDEX "outbox_jobs_userId_idx" ON eventora.outbox_jobs ("userId");
CREATE INDEX "outbox_jobs_bookingId_idx" ON eventora.outbox_jobs ("bookingId");
