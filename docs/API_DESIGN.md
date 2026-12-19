# Eventyra | HTTP contracts

Use /api/v1 unless marked absolute. Braces below denote resource IDs. JSON responses contain data and optional nextCursor. Failures contain code, safe message, optional fieldErrors and requestId. Return 200 for reads and updates, 201 for creation, 202 for pending work and 204 for deletion. Use 400 malformed, 401 unauthenticated, 403 forbidden, 404 missing or foreign, 409 conflicts, 422 validation, 429 throttled and 503 transient failures. Cap pages at 50 and sort by stable key plus ID.

| Access | Method and resource | Input → result |
|---|---|---|
| Public | GET /events, /events/{slug}, /categories | q, city, category, local date range, min/max paise, cursor → published listings with matching tiers or details |
| Public | POST /accounts, /accounts/verify, /accounts/resend, /password/forgot, /password/reset | email and password or single-use token as applicable → generic acknowledgement or completion |
| Auth.js | Absolute /api/auth/[...nextauth] GET and POST | Provider, CSRF, credentials, session and sign-out via supported Auth.js helpers |
| Public | POST /contact | email, subject, message → support case |
| Self | GET and PATCH /me | name and allowed preferences → profile |
| Self | GET /me/wishlist, PUT and DELETE /me/wishlist/{eventId}, GET /me/notifications, PATCH /me/notifications/{id} | Saved set and read state |
| Self | GET and POST /me/application | businessName, contact → status and reason |
| Self | POST /events/{id}/reports, PUT /events/{id}/review | reason or rating and text → case or attended-only review |
| Buyer | POST /bookings | Idempotency-Key, eventId, tier IDs with attendee names, expected quote and terms version → reference, total, status, expiry and optional checkout order |
| Buyer | GET /bookings, /bookings/{id}, /tickets, /tickets/{id}, POST /bookings/{id}/cancel | Scoped history, private admission payload or cancellation outcome |
| Buyer | POST /bookings/{id}/verify | Razorpay order, payment and signature → verified state or pending reconciliation |
| Razorpay | POST /webhooks/razorpay | Raw signed bytes and event ID → 2xx after durable receipt and job commit |
| Organizer | GET and POST /organizer/events, GET and PATCH /organizer/events/{id} | Draft fields and version → owned event |
| Organizer | POST /organizer/events/{id}/images, DELETE /organizer/events/{id}/images/{imageId}, PUT /organizer/events/{id}/tiers, POST /organizer/events/{id}/submit | Multipart image, tier set or expected version → validated state |
| Organizer | GET /organizer/bookings, /organizer/bookings/{id}, /organizer/events/{id}/attendees, /organizer/events/{id}/attendees.csv | eventId, status, cursor → scoped registrations or audited export |
| Organizer | POST /organizer/events/{id}/check-ins | QR token or manually selected ticket ID after roster verification → admitted or 409 with first scan time |
| Organizer | GET /organizer/analytics, GET and PATCH /organizer/settings | Date range and event filter or contact details → owned aggregates or settings |
| Admin | GET /admin/{collection}, /admin/{collection}/{id} | Allowlist users, organizers, events, bookings, payments, reports, audit. Filter by status and dates. |
| Admin | POST /admin/users/{id}/status, /admin/organizers/{id}/decision, /admin/events/{id}/decision, /admin/reports/{id}/resolution | Allowed action, expected version and reason → audited transition |
| Admin | POST /admin/categories, PATCH /admin/categories/{id}, GET /admin/analytics, POST /admin/payments/{id}/refund | Name or archive flag, date range or authorized full refund reason → state or queued work |
| Scheduler | Absolute GET /api/internal/jobs | Bearer secret → bounded expiry, reconciliation, refunds and delivery run counts |

## Retry semantics

- Derive quantity from attendee arrays. Reject duplicate tier IDs, foreign tiers and stale price or terms with a fresh quote. Ignore client identity and never use client amounts for settlement. Same buyer key and canonical request return the original booking. Changed payload returns 409. Use version counters on all moderated records.
- Commit hold before creating the provider order. Only one worker may claim the order intent. Bind the returned ID before exposing checkout. If creation times out, reconcile by receipt or escalate uncertainty. Do not issue a second order blindly. Refresh via GET booking detail with capped backoff.
- Callback and webhook converge on the same capture service. Receipt replay returns success without repeating work. If durable storage fails, return 503 for retry. Deduplicate refunds by payment and policy action. See [security](SECURITY_PLAN.md) and [transaction boundaries](DATABASE_DESIGN.md).
