# Eventyra | PostgreSQL design

## Logical model

Each row has a UUID primary key and createdAt timestamptz. Mutable rows also have updatedAt. Arrows indicate required foreign keys unless marked optional. U denotes a unique constraint. Index referencing columns and queue predicates. Restrict deletion of referenced business records. Archive catalog rows, anonymize eligible personal data and retain financial history under the approved retention schedule.

| Entity | Relationships and principal fields |
|---|---|
| User | normalizedEmail U, passwordHash, verifiedAt, name, role CUSTOMER / ORGANIZER / ADMIN, status ACTIVE / SUSPENDED, sessionVersion, preferences |
| AccountToken | many → User, digest U, purpose VERIFY / RESET, expiresAt, consumedAt |
| OrganizerProfile | userId U → User, businessName, contact, status PENDING / APPROVED / REJECTED / REVOKED, decisionBy optional → User, reason |
| EventCategory | name U, slug U, archivedAt |
| Event | many → OrganizerProfile and EventCategory, slug U, title, description, venueName, address, city, zone, startsAt, endsAt, capacity, status, version, decisionBy optional → User, reason |
| EventImage | many → Event, publicId U, alt, position, dimensions, U(eventId, position) |
| TicketType | many → Event, name, pricePaise, capacity, saleStart, saleEnd, archivedAt, U(eventId, name) |
| Booking | many → User and Event, reference U, requestKey, requestHash, status, expiresAt, totalPaise, currency, termsVersion, confirmedAt, U(userId, requestKey) |
| BookingItem | many → Booking and TicketType, quantity, unitPaise, tierNameSnapshot, U(bookingId, ticketTypeId) |
| BookingGuest | many → BookingItem, ordinal, attendeeName, U(bookingItemId, ordinal) |
| PaymentOrder | bookingId U → Booking, providerOrderId nullable U, receipt U, amountPaise, currency, status |
| Payment | many attempts → PaymentOrder, providerPaymentId U, status, amountPaise, currency, capturedAt |
| Refund | many → Payment, requestKey U, providerRefundId nullable U, amountPaise, status, reason, completedAt |
| DigitalTicket | guestId U → BookingGuest, tokenDigest U, encryptedToken, keyVersion, status VALID / VOID |
| CheckIn | ticketId U → DigitalTicket, operatorId → User, scannedAt |
| Wishlist | → User and Event, U(userId, eventId) |
| Notification | many → User, kind, message, readAt, dedupeKey U |
| Review | → User and Event, rating 1–5, body, moderationStatus, U(userId, eventId) |
| EventReport | optional → Event and User, replyEmail for contact, kind, body, status OPEN / IN_REVIEW / RESOLVED, assignee optional → User, resolution |
| AuditLog | optional actor → User, action, targetKind, targetId, reason, requestId, redacted changes. Append only, polymorphic target retained after archival. |
| WebhookReceipt | provider, eventIdExternal, payloadDigest, processingState, U(provider, eventIdExternal) |
| OutboxJob | kind, businessKey U, minimal payload, state, attempts, nextRunAt, leaseUntil, lastErrorCode |
| RateLimitBucket | hashedScope, windowStart, count, expiresAt, U(hashedScope, windowStart) |

An organizer has many events. Each event has many tiers and bookings. BookingItem connects bookings to tiers. Each guest has zero or one ticket and each ticket has zero or one check-in. A free booking has no payment order.

## Constraints and access paths

- Use integer paise with bounded inputs, checked multiplication and bigint totals serialized as decimal strings when needed. Require INR, nonnegative prices, positive quantities and capacities, start before end and sale close no later than event start. Add SQL checks through reviewed migrations where Prisma cannot express them.
- Enforce item and tier event equality, guest count, total equality and sum of tier capacities ≤ venue allocation under the event write lock. Freeze sold tier terms. Reject reductions below confirmed plus active holds. Partial unique index for one winning capture per order using a winner flag. Record additional captures as exceptions.
- Index Event(status, startsAt, id), (city, categoryId, startsAt), (organizerId, status), Booking(eventId, status, expiresAt), (userId, createdAt), BookingItem(ticketTypeId), Payment(status, capturedAt), Notification(userId, readAt, createdAt), EventReport(status, createdAt), AuditLog(targetKind, targetId, createdAt), OutboxJob(state, nextRunAt). Validate search plans against realistic data.

## State and transaction boundaries

1. DRAFT → SUBMITTED → PUBLISHED or REJECTED → DRAFT. Compare version on moderation. Withdraw unsold listings for substantive edits and reapproval. Lock sold schedule, location and prices pending support review. PUBLISHED → PAUSED or CANCELLED. Ended is derived from endsAt.
2. At READ COMMITTED lock the event first, affected tiers by ID, then bookings and payments in consistent order. All inventory writers follow this order. Recheck access, status, sale windows and database wall time after locking. Reuse matching idempotent requests. Count CONFIRMED items plus unexpired HELD items per tier. Check buyer limits, compute snapshots and write booking, items and guests atomically. Zero total immediately confirms and issues tickets. Otherwise create HELD and a local order intent. Retry deadlocks with bounded jitter.
3. HELD → EXPIRED when deadline ≤ database time. Expired holds stop counting even if cleanup lags. Worker marks rows under the same locks. Confirmation rechecks deadline and cancellation under lock. Verified matching capture changes HELD → CONFIRMED, writes winner, tickets, notifications and outbox once. Late, duplicate-charge or mismatched captures enter review with no extra tickets. Refund verified surplus payments.
4. Cancellation locks event and booking, checks admission history, voids tickets and changes booking to CANCELLED in one commit. For mass cancellation first block admission and sales at event level, then process bookings in retryable batches. Financial states remain separate. Orders move from CREATING to OPEN, PAID or REVIEW. Attempts are AUTHORIZED, FAILED or CAPTURED. Refunds are PENDING, SUCCEEDED or FAILED. Never regress a capture on stale events.
5. Check-in locks event, booking and ticket, validates admission, then inserts CheckIn atomically. Uniqueness resolves repeat scans. Enqueue side effects in the same commit. See [security](SECURITY_PLAN.md) for provider verification.
