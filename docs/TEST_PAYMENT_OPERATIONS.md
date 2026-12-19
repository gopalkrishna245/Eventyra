# Phase 4 | Razorpay TEST payment operations

## Environment

Apply the test-payment migration and [grant-payments.sql](../scripts/grant-payments.sql) to the isolated development database. The free-admission constraints are upgraded for bounded integer INR paise and held/expired booking states. Runtime sessions must remain UTC. Configure:

- PAYMENTS_ENABLED=true only in the protected test environment.
- RAZORPAY_KEY_ID with the rzp_test_ prefix and its matching RAZORPAY_KEY_SECRET.
- RAZORPAY_WEBHOOK_SECRET generated separately from the API secret. During rotation, retain RAZORPAY_WEBHOOK_PREVIOUS_SECRET for callbacks signed before rotation, then remove it after the provider retry window.
- The existing TICKET_KEY, NEXTAUTH_URL, CRON_SECRET, Resend and database values.

Startup and provider calls reject live keys and Vercel production. Payment creation remains disabled by default. Test credential handling follows the [Razorpay authentication](https://razorpay.com/docs/api/authentication/) and [checkout integration](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/) documentation.

Use an isolated Razorpay TEST account and configure automatic payment capture. Subscribe to payment.authorized, payment.captured, payment.failed, order.paid, refund.created, refund.processed and refund.failed at the HTTPS URL /api/v1/webhooks/razorpay. The endpoint verifies the untouched request body using HMAC-SHA256 and uniquely records the provider's event ID and body digest. It does not issue admission from webhook payload claims.

## Booking

An organizer can set a free price or a TEST ticket price between ₹1 and ₹100,000. Published price changes require review. Prices and the accepted terms version are snapshotted in booking items. A buyer can select mixed tiers and see the full price. The server calculates the total and validates the client's expected quote.

Under the same identity/admission write lock and event/tier row locks, the server counts confirmed places and unexpired held places toward capacity and the customer's six-place limit. A paid request creates a HELD booking and local order intent. The deadline is the earliest of ten minutes, event start or any selected tier's sales close. Expired holds stop consuming inventory even with a delayed scheduler. Free requests still confirm and issue tickets immediately.

Only a claimed order intent can trigger a create-order POST. An ambiguous response is reconciled using the unique receipt. Never manually create a second order for the same booking. The browser receives the TEST key ID, bound provider order ID, amount and currency from the authenticated endpoint. Callback verification uses the stored order ID and checks the HMAC before fetching the payment. Provider reads must confirm exact INR amount, order and captured status. A verified eligible capture wins the unique capture index and issues one credential per guest atomically.

A verified capture after deadline, after cancellation, after organizer/buyer suspension, or a surplus capture enters review and queues a full original-method refund when safe. Mismatched or externally partially refunded payments are flagged for review. Confirmed paid sales are final for voluntary changes. A customer can release an unpaid reservation. An administrator can cancel an event and queue refunds, or approve an exceptional full refund of an unadmitted booking using a recorded reason. Existing check-ins remain historical facts. Confirmed payment, cancellation and refund state are shown on the booking page.

## Scheduler and reconciliation

Configure a minute-capable scheduler to request GET /api/internal/jobs with Authorization: Bearer <CRON_SECRET>. The worker marks expired holds, reconciles submitted order intents using provider receipts, polls payment attempts, processes durable webhook receipts, and handles refunds. Continue running reconciliation with test credentials during any sales pause. The separate existing /api/internal/booking-mail endpoint handles booking email. No credentials are included in URLs.

Order and refund work uses bounded batches and renewable processing through expiring leases. Refunds use stable local IDs for the receipt and X-Refund-Idempotency header. Reconcile refund lists before attempting a POST. Once a refund ID is known, fetch its current provider status. Replayed or reordered events cannot regress a successful refund. A provider-confirmed failure, mismatched refund or exhausted retry becomes visible in /admin/payments. Investigate the test account ledger and document the outcome before manually resolving such cases. An order with uncertain creation remains under review until its receipt is found. Monitor the pending queue and review cases throughout testing.

Official references: [Order creation](https://razorpay.com/docs/api/orders/create/), [order receipt lookup](https://razorpay.com/docs/api/orders/fetch-all/), [payment lookup by order](https://razorpay.com/docs/api/orders/fetch-payments/), [webhook validation](https://razorpay.com/docs/webhooks/validate-test/), [idempotent normal refunds](https://razorpay.com/docs/api/refunds/normal-refunds-idempotent/).

## Verification

The restricted PostgreSQL browser suite uses a test-only provider double. It checks the Checkout options, signature failures, authorized-only payment, capture via competing callback/webhook, signed webhook replay, capacity release, late capture, duplicate charge and lost order/refund response handling. It also runs the previous free booking, identity and catalog regression tests.

Before closing the hosted sandbox gate, configure actual TEST credentials and webhook delivery in a protected deployment. Perform a real Razorpay TEST checkout and failure, replay a test webhook, allow an unpaid hold to expire, and cancel a confirmed paid test event to verify its original-method refund in both Eventyra and Razorpay. Test mode requires no live payment credentials. No actual provider verification is claimed by the local test double.

