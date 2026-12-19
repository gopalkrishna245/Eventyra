# Phase 3 | Free admission operations

Apply the catalog and free admission migrations in sequence. Run [grant-admission.sql](../scripts/grant-admission.sql) with psql for the existing application login. Keep the eventora schema outside the Supabase Data API. The new migration restricts monetary amounts to zero and permits only confirmed or cancelled bookings.

The database runtime session must use UTC (including pooler connections). Supabase defaults to UTC according to its [database configuration documentation](https://supabase.com/docs/guides/database/postgres/configuration). Verify with npm run db:check. India time is displayed and interpreted in the application. The disposable test database is explicitly configured to UTC because a non-UTC session caused a timestamp offset in local adapter tests.

Set TICKET_KEY to 32 random bytes encoded as base64 and TICKET_KEY_VERSION to 1. The application stores only the SHA-256 lookup digest and AES-GCM encrypted admission token with the guest ID as associated data. Retain previous keys for ticket redisplay. For version 2 and later supply TICKET_KEY_2, TICKET_KEY_3 and so on before changing the current version. Use independent secrets and store them securely.

## Free admission

1. An approved organizer creates an event with free tiers, sets the local sale window and submits it. An administrator publishes the listing.
2. A verified customer uses Book free tickets, selects one to six named guests across tiers and accepts free-v1 terms. The confirmation transaction locks the event and its tiers. It checks current listing visibility, sale windows, zero prices, tier and event inventory and the buyer limit before issuing tickets. Repeating the same request key and payload returns the original booking.
3. Booking details link to individual private QR credentials and an accessible manual code. The account shows notification history and the customer's email preference. Keep the QR private and share it only with its assigned guest.
4. The organizer opens the event's attendee roster or check-in page. A verified organizer can admit during the window beginning one hour before the scheduled start and ending at the scheduled end. Camera access requires HTTPS or localhost and permission. When unavailable, verify the named guest and use roster admission. Both paths use the same transaction and unique CheckIn constraint.
5. Before event start, the customer can cancel the entire booking only if nobody in it has been admitted. Cancelling releases the places and voids the tickets. An admin can cancel the event, which marks confirmed bookings cancelled, voids unused tickets, preserves admission records and queues notices. Paused events block admission until republished. Listings with historical bookings cannot be returned to draft, preserving sold terms and references.

Identity, catalog and free-admission writes reuse a transaction advisory lock to coordinate access revocation with event inventory updates. Event and tier row locks are acquired in consistent order. This is a conservative pilot design. Benchmark contention under realistic multi-event demand before expanding throughput. Phase 4 will need to extend the free-only constraints and handle holds and payments.

## Booking email delivery

The confirmation or cancellation transaction creates an in-app notification and an outbox job. The worker claims up to eight eligible jobs using SKIP LOCKED and a two-minute lease, then calls Resend outside the booking transaction. Jobs retry up to five times with exponential delay and use their unique business key as a Resend idempotency key. The customer can opt out of booking emails through Profile. In-app notifications remain available.

Configure a verified Resend sender and a random CRON_SECRET of at least 32 characters. Configure a protected scheduler to request GET /api/internal/booking-mail every minute with the header Authorization: Bearer <CRON_SECRET>. Do not expose the secret in URLs. Vercel Hobby daily schedules cannot provide timely mail delivery. Monitor pending and failed jobs and investigate exhausted attempts before an operator resets them. No QR tokens are emailed or included in worker URLs.

## Verification

Run npm run check and npm run test:e2e. The restricted disposable PostgreSQL browser suite (npm run test:identity) covers the booking, private QR, cancellation, roster, duplicate admission, profile and inbox flows alongside previous catalog and identity tests. Its integration test launches concurrent booking requests for ten places and verifies atomic check-in and request replay behavior. External mail is intercepted in the test process. Verify real provider delivery and camera scanning on the intended venue device in the controlled pilot before admitting real guests with Eventyra.

