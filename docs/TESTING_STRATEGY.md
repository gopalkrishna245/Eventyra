# Eventyra | Verification strategy

## Test environments

Use Vitest for domain rules and integration tests against disposable PostgreSQL with actual migrations, independent connections and isolated fixtures. Use a controllable clock for pure logic and database-relative deadlines in transaction tests. Never substitute SQLite for locking tests. Use Playwright for browser journeys in Chromium, WebKit and Firefox with desktop and mobile viewports. Generate temporary identities by role and clean up after each suite. External adapters default to deterministic doubles. Run separate protected sandbox checks against Razorpay TEST, Cloudinary and Resend.

## Evidence by risk

| Area | Exercise | Required observation |
|---|---|---|
| Identity | Expired, reused and concurrent reset tokens, revoked sessions, role tampering and forged origins | One successful consumption at most, old sessions denied, no privileged mutation |
| Catalog | Draft visibility, simultaneous moderation, rejected resubmission, archived category, invalid upload, owner swap | One valid transition, safe media and private drafts |
| Discovery | City plus date boundary, overlapping price filters, cursor pages, sold-out tiers | Matching event appears once with correct local time and price |
| Inventory | Start 100 concurrent distinct buyers for 10 places using a barrier, retry one key and race two mixed-tier orders | Exactly 10 places under healthy conditions, zero negative availability, no partial mixed order or duplicate booking |
| Expiry | Delay worker, race capture with final place resale and test deadline equality | Expired inventory reusable, only eligible holder gets admission, surplus capture enters recovery |
| Payments | Bad signatures, altered raw bytes, wrong amount or currency, authorization only, callback before and after webhook, duplicate deliveries, timeout after provider success | No unverified tickets, one winning capture, one ticket per guest and one notification job per transition |
| Cancellation | Race check-in and cancellation, interrupt batch and replay refund | No new admission after cancellation, no excess refund, visible pending and failure states |
| Admission | Simultaneous scans on two devices, wrong event, void token, offline camera | Exactly one check-in per valid ticket, clear rejection or manual recovery |
| Privacy | Direct foreign IDs, CSV formula prefixes, shared cache, suspended organizer, secret scan | No cross-account data or unauthorized writes, safe export and redacted logs |
| Reporting | Known fixtures with free places, failed attempts, multi-item purchases and a later refund | Aggregates match independently calculated ledger and date windows |
| Resilience | Mail outage, duplicate worker leases, missing webhook, exhausted database pool, restore drill | Durable retry or visible escalation, consistent records after recovery |

## Release workflow

- Every change runs strict type checking, lint, unit tests, clean migration, PostgreSQL integration and critical browser journeys. Also upgrade a previous-schema fixture. Keep traces and sanitized failure artifacts. Block merges on critical failures.
- MVP browser journey covers registration through publication, discovery, free booking, ticket reopening, scan and duplicate rejection. Test keyboard-only navigation, screen reader labels, reduced motion, dark mode, zoom and phone reflow. Include failed requests and retry.
- Paid gate requires a real sandbox checkout and signed webhook plus refund reconciliation. Keep secrets out of fork builds. Scheduled tests cover parallel load, delayed jobs and provider drift. Record latency, lock waits, queue age and error rates.
- Before release compare mobile budgets with [requirements](PROJECT_REQUIREMENTS.md), verify monitoring and rollback, and record build, environment, fixtures, observed results and unresolved risks. See the [Phase 6 release readiness runbook](RELEASE_READINESS.md) for local verification evidence and remaining hosted gates.
