-- AlterTable
ALTER TABLE "eventora"."users" ADD COLUMN     "theme" TEXT NOT NULL DEFAULT 'SYSTEM';

-- AlterTable
ALTER TABLE "eventora"."event_categories" ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "eventora"."event_reports" ADD COLUMN     "assigneeId" UUID,
ADD COLUMN     "resolution" TEXT,
ADD COLUMN     "resolvedAt" TIMESTAMPTZ(3),
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "eventora"."wishlists" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "wishlists_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eventora"."reviews" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "rating" INTEGER NOT NULL,
    "body" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "version" INTEGER NOT NULL DEFAULT 0,
    "moderatorId" UUID,
    "reason" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "reviews_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "wishlists_eventId_idx" ON "eventora"."wishlists"("eventId");

-- CreateIndex
CREATE UNIQUE INDEX "wishlists_userId_eventId_key" ON "eventora"."wishlists"("userId", "eventId");

-- CreateIndex
CREATE INDEX "reviews_eventId_status_createdAt_idx" ON "eventora"."reviews"("eventId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "reviews_status_createdAt_idx" ON "eventora"."reviews"("status", "createdAt");

-- CreateIndex
CREATE INDEX "reviews_moderatorId_idx" ON "eventora"."reviews"("moderatorId");

-- CreateIndex
CREATE UNIQUE INDEX "reviews_userId_eventId_key" ON "eventora"."reviews"("userId", "eventId");

-- CreateIndex
CREATE INDEX "event_reports_assigneeId_idx" ON "eventora"."event_reports"("assigneeId");

-- AddForeignKey
ALTER TABLE "eventora"."event_reports" ADD CONSTRAINT "event_reports_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "eventora"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventora"."wishlists" ADD CONSTRAINT "wishlists_userId_fkey" FOREIGN KEY ("userId") REFERENCES "eventora"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventora"."wishlists" ADD CONSTRAINT "wishlists_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "eventora"."events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventora"."reviews" ADD CONSTRAINT "reviews_userId_fkey" FOREIGN KEY ("userId") REFERENCES "eventora"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventora"."reviews" ADD CONSTRAINT "reviews_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "eventora"."events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventora"."reviews" ADD CONSTRAINT "reviews_moderatorId_fkey" FOREIGN KEY ("moderatorId") REFERENCES "eventora"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE eventora.users ADD CONSTRAINT user_theme_check CHECK (theme IN ('SYSTEM','LIGHT','DARK'));
ALTER TABLE eventora.reviews ADD CONSTRAINT review_rating CHECK (rating BETWEEN 1 AND 5);
ALTER TABLE eventora.reviews ADD CONSTRAINT review_status CHECK (status IN ('PENDING','PUBLISHED','HIDDEN'));
ALTER TABLE eventora.event_reports ADD CONSTRAINT report_status CHECK (status IN ('OPEN','IN_REVIEW','ESCALATED','RESOLVED'));
REVOKE ALL ON eventora.wishlists, eventora.reviews FROM PUBLIC;
