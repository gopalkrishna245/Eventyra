# Eventyra | System architecture

## Runtime and trust boundaries

Browser → Vercel Next.js App Router (Node runtime) → domain services → Prisma → Supabase PostgreSQL. The same services handle server rendering, HTTP mutations and scheduled work. No database credentials or privileged Supabase client reach the browser.

- Server Components fetch public listings and authorized read models directly. Client islands handle filters, React Hook Form, Motion, Recharts, Razorpay Checkout and camera input. Route Handlers expose the [HTTP contracts](API_DESIGN.md). Validate with Zod at entry and enforce invariants inside services.
- Identity owns Auth.js credentials, verification, recovery, session revocation and roles. Catalog owns categories, venue information, listing transitions and Cloudinary assets. Moderation owns approvals, complaints and suspension. Orders owns inventory, price snapshots, expiry and cancellations. Payments owns Razorpay verification and reconciliation. Admission owns QR credentials and check-ins. Messaging owns notifications and Resend. Reporting reads scoped aggregates.
- Keep provider SDKs behind server adapters. Inject clock and provider doubles for deterministic tests. Use Postgres time for production deadlines. Commit state changes, audit records and durable work together. Never hold row locks while contacting a provider.
- A protected scheduled worker leases bounded batches using SKIP LOCKED and a lease deadline. Retry transient failures with backoff and jitter. Escalate exhausted jobs to a visible operator queue. Use unique business keys and provider reconciliation before retrying uncertain financial calls. Email failures never roll back tickets.
- Cache public metadata only, invalidate on publication, suspension or cancellation. Recheck visibility before showing details and inventory before purchase. Account data, QR payloads and checkout responses are private and uncached. Index published listings and use cursor pagination. Start with PostgreSQL search and add a dedicated index service only after measuring need.

## Operational decisions

| Choice | Benefit and cost |
|---|---|
| Modular monolith | Single deployment and atomic transactions simplify correctness. A hot event can consume shared capacity. Bound pool sizes and worker batches, then split workers if queue age rises. |
| Auth.js v4 credentials and JWT | Stable App Router option with custom registration and password recovery. Requires database status and session-version checks on protected requests. Supabase provides Postgres only. |
| Pooled serverless access | Limits open connections. Avoid session-local assumptions and use a separate migration connection. Deploy near the database. |
| Online opaque admission tokens | Immediate revocation and reliable duplicate prevention require venue connectivity. Provide authenticated manual lookup during camera failures. |
| Database outbox | Durable retries without another hosted queue. Requires scheduling, monitoring and cleanup. Booking correctness never depends on timely cron execution. |

## Operations

Correlate request, booking, provider event and job IDs in redacted logs. Alert on capture without confirmation, inventory mismatch, expired leases, refund backlog, repeated authorization failures and elevated latency. Report confirmed places, unique check-ins, gross captured paise, completed refunds and net collections separately. Aggregate payments before joining items to avoid multiplication. Attribute collections by capture date and refunds by completion date. Net collections do not imply organizer payout.

Use isolated development, preview and production environments. Apply backward-compatible migrations in a single release job, deploy behind flags, smoke test and enable incrementally. Roll back application flags first. Preserve payment ingestion during sales pauses. Restore backups into isolation and reconcile against provider history before reopening sales. See [setup](ENVIRONMENT_SETUP.md) and [test gates](TESTING_STRATEGY.md).
