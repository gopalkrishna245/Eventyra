# Eventyra | Security and abuse controls

## Identity and authorization

- Use Auth.js v4 Credentials with encrypted JWT sessions and server-managed users. Normalize email, require ownership verification, allow password managers, hash passwords with Argon2id and benchmark cost before deployment. Use random 256-bit hashed single-use verification and recovery tokens with proposed 24-hour and 20-minute lifetimes respectively. Consume on explicit POST. Invalidate outstanding resets and increment sessionVersion on password change.
- Use Secure, HttpOnly, SameSite cookies in deployed environments. Check current user status, role, sessionVersion and approved organizer ownership on each protected read or mutation. Deny by default. Scope resource queries by owner, including exports and images. Only system-controlled provisioning creates the initial admin. Require admin MFA before public launch, with audited recovery. Prevent last-admin suspension and self-approval.
- Use Auth.js CSRF protections for auth endpoints. Require same-origin validation and session-bound CSRF tokens on cookie-authenticated writes. Restrict CORS, validate redirect destinations and reject unexpected content types. Scheduler and provider endpoints use independent authentication.
- Atomically throttle by hashed IP from trusted infrastructure plus account or event. Start with five login failures per 15 minutes per identity, three recovery emails per hour and ten booking attempts per minute per buyer. Apply broader IP caps, separate scanner limits and Retry-After. Tune for shared venue networks. Avoid account enumeration and fail closed on unavailable write protection.

## Financial trust

1. Reject non-test Razorpay credentials during startup and order creation. Use server-created INR orders with automatic capture configured in the test account. Browser receives only key ID and checkout data.
2. Verify callback HMAC-SHA256 over stored order ID, vertical bar and payment ID using the API secret. Check supplied order ID against storage. Compare fixed-length decoded signatures in constant time. Fetch payment server-side and require captured status, matching order, currency and exact amount.
3. Verify X-Razorpay-Signature against untouched raw bytes with the separate webhook secret before parsing. Bound body size. Support prior secrets for the retry window. Store x-razorpay-event-id uniquely with a digest and durable job containing required provider IDs. Investigate conflicting digests. Re-fetch provider state before fulfillment.
4. Apply [transaction rules](DATABASE_DESIGN.md) even on callback/webhook races. Authorization alone never issues tickets. Reconcile missing events, late captures, unknown refunds and provider outages. Restrict refund execution to audited policy jobs or authorized admins. Sum pending and completed refunds under lock to prevent excess.

## Data and operations

- Validate strict Zod allowlists, lengths and pagination. Use bound queries, escaped rendering and plain text descriptions. Block arbitrary remote fetches. Stream or bound banner uploads to 3 MB, verify magic bytes and decode JPEG, PNG or WebP with pixel limits. Re-encode without metadata. Generate random Cloudinary IDs server-side, isolate draft assets with signed delivery and clean orphans. Reject SVG and client-selected ownership.
- Generate opaque random 256-bit QR values. Store a lookup digest and authenticated encrypted copy for redisplay. Keep keys versioned. No personal data in QR, URLs or logs. Use authenticated POST scanning and unique CheckIn. Manual admission requires owner confirmation and audit.
- Disable public database access to application tables, restrict Supabase grants and enable RLS where exposed. Prisma runtime uses a least-privilege role. Separate migration credentials. Require TLS, isolate secrets by environment and rotate on exposure. Restrict CSP to required checkout, image and first-party origins after report-only testing. Block framing, MIME sniffing and sensitive referrers.
- Limit CSV fields, neutralize spreadsheet formulas, quote cells and audit downloads. Log decisions, access changes, check-ins, refunds and failed verification without tokens, passwords, card data or raw payloads. Restrict audit updates and deletion. Agree retention and erasure periods before collecting real data.
- On suspected compromise pause affected writes, revoke credentials and sessions, preserve redacted evidence, reconcile financial records and document recovery. Test restore and incident escalation before launch.

Provider references include [Razorpay checkout verification](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/) and [raw webhook validation and retries](https://razorpay.com/docs/webhooks/validate-test/).
