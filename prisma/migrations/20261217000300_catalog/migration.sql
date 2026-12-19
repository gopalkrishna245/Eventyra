-- CreateEnum
CREATE TYPE "eventora"."EventStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'REJECTED', 'PUBLISHED', 'PAUSED', 'CANCELLED');

-- CreateTable
CREATE TABLE "eventora"."event_categories" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "archivedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eventora"."events" (
    "id" UUID NOT NULL,
    "organizerId" UUID NOT NULL,
    "categoryId" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "schedule" TEXT NOT NULL,
    "venue" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "zone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "startsAt" TIMESTAMPTZ(3) NOT NULL,
    "endsAt" TIMESTAMPTZ(3) NOT NULL,
    "capacity" INTEGER NOT NULL,
    "status" "eventora"."EventStatus" NOT NULL DEFAULT 'DRAFT',
    "version" INTEGER NOT NULL DEFAULT 0,
    "decisionById" UUID,
    "reason" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eventora"."event_images" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "publicId" TEXT NOT NULL,
    "alt" TEXT NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_images_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eventora"."ticket_types" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "pricePaise" INTEGER NOT NULL DEFAULT 0,
    "capacity" INTEGER NOT NULL,
    "saleStart" TIMESTAMPTZ(3) NOT NULL,
    "saleEnd" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ticket_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eventora"."event_reports" (
    "id" UUID NOT NULL,
    "eventId" UUID,
    "userId" UUID,
    "replyEmail" TEXT,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_reports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "event_categories_slug_key" ON "eventora"."event_categories"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "event_categories_name_key" ON "eventora"."event_categories"("name");

-- CreateIndex
CREATE UNIQUE INDEX "events_slug_key" ON "eventora"."events"("slug");

-- CreateIndex
CREATE INDEX "events_status_startsAt_id_idx" ON "eventora"."events"("status", "startsAt", "id");

-- CreateIndex
CREATE INDEX "events_city_categoryId_startsAt_idx" ON "eventora"."events"("city", "categoryId", "startsAt");

-- CreateIndex
CREATE INDEX "events_categoryId_idx" ON "eventora"."events"("categoryId");

-- CreateIndex
CREATE INDEX "events_organizerId_status_idx" ON "eventora"."events"("organizerId", "status");

-- CreateIndex
CREATE INDEX "events_decisionById_idx" ON "eventora"."events"("decisionById");

-- CreateIndex
CREATE UNIQUE INDEX "event_images_eventId_key" ON "eventora"."event_images"("eventId");

-- CreateIndex
CREATE UNIQUE INDEX "event_images_publicId_key" ON "eventora"."event_images"("publicId");

-- CreateIndex
CREATE UNIQUE INDEX "ticket_types_eventId_name_key" ON "eventora"."ticket_types"("eventId", "name");

-- CreateIndex
CREATE INDEX "event_reports_status_createdAt_idx" ON "eventora"."event_reports"("status", "createdAt");

-- CreateIndex
CREATE INDEX "event_reports_eventId_idx" ON "eventora"."event_reports"("eventId");

-- CreateIndex
CREATE INDEX "event_reports_userId_idx" ON "eventora"."event_reports"("userId");

-- AddForeignKey
ALTER TABLE "eventora"."events" ADD CONSTRAINT "events_organizerId_fkey" FOREIGN KEY ("organizerId") REFERENCES "eventora"."organizer_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventora"."events" ADD CONSTRAINT "events_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "eventora"."event_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventora"."events" ADD CONSTRAINT "events_decisionById_fkey" FOREIGN KEY ("decisionById") REFERENCES "eventora"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventora"."event_images" ADD CONSTRAINT "event_images_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "eventora"."events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventora"."ticket_types" ADD CONSTRAINT "ticket_types_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "eventora"."events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventora"."event_reports" ADD CONSTRAINT "event_reports_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "eventora"."events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventora"."event_reports" ADD CONSTRAINT "event_reports_userId_fkey" FOREIGN KEY ("userId") REFERENCES "eventora"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE eventora.events
  ADD CONSTRAINT event_time_order CHECK ("endsAt" > "startsAt"),
  ADD CONSTRAINT event_capacity_positive CHECK (capacity BETWEEN 1 AND 10000),
  ADD CONSTRAINT event_ist CHECK (zone = 'Asia/Kolkata');
ALTER TABLE eventora.ticket_types
  ADD CONSTRAINT tier_time_order CHECK ("saleEnd" > "saleStart"),
  ADD CONSTRAINT tier_amount_positive CHECK (capacity BETWEEN 1 AND 10000 AND "pricePaise" >= 0);
ALTER TABLE eventora.event_reports
  ADD CONSTRAINT report_source CHECK (("eventId" IS NULL AND "userId" IS NULL AND "replyEmail" IS NOT NULL)
    OR ("eventId" IS NOT NULL AND "userId" IS NOT NULL AND "replyEmail" IS NULL));
REVOKE ALL ON eventora.event_categories, eventora.events, eventora.event_images,
  eventora.ticket_types, eventora.event_reports FROM PUBLIC;
INSERT INTO eventora.event_categories (id, slug, name) VALUES
  ('ad880022-bd4e-4e8b-b68d-c2565b8d3001', 'music', 'Music'),
  ('ad880022-bd4e-4e8b-b68d-c2565b8d3002', 'arts-culture', 'Arts and culture'),
  ('ad880022-bd4e-4e8b-b68d-c2565b8d3003', 'business', 'Business'),
  ('ad880022-bd4e-4e8b-b68d-c2565b8d3004', 'community', 'Community'),
  ('ad880022-bd4e-4e8b-b68d-c2565b8d3005', 'food-drink', 'Food and drink'),
  ('ad880022-bd4e-4e8b-b68d-c2565b8d3006', 'sports-wellness', 'Sports and wellness'),
  ('ad880022-bd4e-4e8b-b68d-c2565b8d3007', 'workshops', 'Workshops');
