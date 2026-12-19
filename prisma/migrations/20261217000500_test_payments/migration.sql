-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "eventora"."BookingStatus" ADD VALUE 'HELD';
ALTER TYPE "eventora"."BookingStatus" ADD VALUE 'EXPIRED';

-- AlterTable
ALTER TABLE "eventora"."bookings" ADD COLUMN     "expiresAt" TIMESTAMPTZ(3),
ALTER COLUMN "confirmedAt" DROP NOT NULL,
ALTER COLUMN "confirmedAt" DROP DEFAULT;

-- CreateTable
CREATE TABLE "eventora"."payment_orders" (
    "id" UUID NOT NULL,
    "bookingId" UUID NOT NULL,
    "providerOrderId" TEXT,
    "receipt" TEXT NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "status" TEXT NOT NULL DEFAULT 'CREATING',
    "submittedAt" TIMESTAMPTZ(3),
    "nextCheckAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leaseUntil" TIMESTAMPTZ(3),
    "leaseToken" TEXT,
    "errorCode" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eventora"."payments" (
    "id" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "providerPaymentId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "currency" TEXT NOT NULL,
    "winner" BOOLEAN NOT NULL DEFAULT false,
    "capturedAt" TIMESTAMPTZ(3),
    "reviewReason" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eventora"."refunds" (
    "id" UUID NOT NULL,
    "paymentId" UUID NOT NULL,
    "providerRefundId" TEXT,
    "amountPaise" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "reason" TEXT NOT NULL,
    "completedAt" TIMESTAMPTZ(3),
    "nextCheckAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leaseUntil" TIMESTAMPTZ(3),
    "leaseToken" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "errorCode" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refunds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eventora"."webhook_receipts" (
    "id" UUID NOT NULL,
    "eventIdExternal" TEXT NOT NULL,
    "payloadDigest" TEXT NOT NULL,
    "providerOrderId" TEXT,
    "providerPaymentId" TEXT,
    "providerRefundId" TEXT,
    "state" TEXT NOT NULL DEFAULT 'PENDING',
    "nextCheckAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "webhook_receipts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "payment_orders_bookingId_key" ON "eventora"."payment_orders"("bookingId");

-- CreateIndex
CREATE UNIQUE INDEX "payment_orders_providerOrderId_key" ON "eventora"."payment_orders"("providerOrderId");

-- CreateIndex
CREATE UNIQUE INDEX "payment_orders_receipt_key" ON "eventora"."payment_orders"("receipt");

-- CreateIndex
CREATE INDEX "payment_orders_nextCheckAt_idx" ON "eventora"."payment_orders"("nextCheckAt");

-- CreateIndex
CREATE UNIQUE INDEX "payments_providerPaymentId_key" ON "eventora"."payments"("providerPaymentId");

-- CreateIndex
CREATE INDEX "payments_orderId_idx" ON "eventora"."payments"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "refunds_paymentId_key" ON "eventora"."refunds"("paymentId");

-- CreateIndex
CREATE UNIQUE INDEX "refunds_providerRefundId_key" ON "eventora"."refunds"("providerRefundId");

-- CreateIndex
CREATE INDEX "refunds_status_nextCheckAt_idx" ON "eventora"."refunds"("status", "nextCheckAt");

-- CreateIndex
CREATE UNIQUE INDEX "webhook_receipts_eventIdExternal_key" ON "eventora"."webhook_receipts"("eventIdExternal");

-- CreateIndex
CREATE INDEX "webhook_receipts_state_nextCheckAt_idx" ON "eventora"."webhook_receipts"("state", "nextCheckAt");

-- CreateIndex
CREATE INDEX "bookings_status_expiresAt_idx" ON "eventora"."bookings"("status", "expiresAt");

-- AddForeignKey
ALTER TABLE "eventora"."payment_orders" ADD CONSTRAINT "payment_orders_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "eventora"."bookings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventora"."payments" ADD CONSTRAINT "payments_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "eventora"."payment_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventora"."refunds" ADD CONSTRAINT "refunds_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "eventora"."payments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE eventora.bookings DROP CONSTRAINT booking_free;
ALTER TABLE eventora.bookings ADD CONSTRAINT booking_amount CHECK ("totalPaise" BETWEEN 0 AND 60000000 AND currency = 'INR');
ALTER TABLE eventora.bookings ADD CONSTRAINT booking_hold CHECK (status::text <> 'HELD' OR ("expiresAt" IS NOT NULL AND "confirmedAt" IS NULL AND "totalPaise" > 0));
ALTER TABLE eventora.bookings ADD CONSTRAINT booking_confirmation CHECK (status::text <> 'CONFIRMED' OR "confirmedAt" IS NOT NULL);
ALTER TABLE eventora.booking_items DROP CONSTRAINT booking_item_free;
ALTER TABLE eventora.booking_items ADD CONSTRAINT booking_item_amount CHECK (quantity BETWEEN 1 AND 6 AND "unitPaise" BETWEEN 0 AND 10000000);
ALTER TABLE eventora.payment_orders ADD CONSTRAINT order_amount CHECK ("amountPaise" > 0 AND currency = 'INR' AND status IN ('CREATING','OPEN','PAID','REVIEW'));
ALTER TABLE eventora.payments ADD CONSTRAINT payment_amount CHECK ("amountPaise" > 0 AND status IN ('CREATED','AUTHORIZED','FAILED','CAPTURED','REFUNDED'));
ALTER TABLE eventora.refunds ADD CONSTRAINT refund_amount CHECK ("amountPaise" > 0 AND status IN ('PENDING','SUCCEEDED','FAILED'));
CREATE UNIQUE INDEX payments_one_winner ON eventora.payments ("orderId") WHERE winner;
REVOKE ALL ON eventora.payment_orders, eventora.payments, eventora.refunds, eventora.webhook_receipts FROM PUBLIC;
