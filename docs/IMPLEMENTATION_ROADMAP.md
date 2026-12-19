# Eventyra | Implementation roadmap

All phases await architecture approval. Each phase ends with a separately runnable demonstration against isolated data. Credentials below are incremental. Use the preceding phase's environment where applicable. Provider doubles support local work, while actual integration gates require sandbox evidence.

## 0 · Platform foundation

- Depends on architecture approval. Needs development Supabase, Git hosting and Vercel preview access for hosted checks.
- Decide region, budget, package manager and stable version baseline. Risks include peer conflicts and pool exhaustion.
- Pass when a clean checkout builds with strict types, migrations work on empty and upgraded databases, preview connects with restricted grants and a rollback drill succeeds.

## 1 · Identity and permissions

- Depends on 0. Needs session and token secrets, Resend test access and controlled admin provisioning.
- Approve email/password, verification, organizer eligibility and admin second factor. Risks include enumeration, stale claims and privilege escalation.
- Pass when a verified buyer can recover access, apply, receive approval or rejection and lose protected access immediately after suspension. Prove role and ownership denials with direct requests.

## 2 · Catalog and discovery

- Depends on 1. Needs Cloudinary sandbox credentials and authorized imagery.
- Approve categories, one-occurrence venue model and moderation rules. Risks include malicious media, stale approvals and incorrect time filtering.
- Pass when an organizer saves and revises a draft, configures free tiers, submits and receives a decision. Only published events appear in combined filters. Admin can pause a reported listing. About and contact work on phone and desktop.

## 3 · Free admission MVP

- Depends on 2. Needs QR encryption key, scheduled worker secret, Resend sender and HTTPS camera access. No payment account needed.
- Approve named guests, six-place limit, cancellation cutoff, admission window and online venue operations. Risks include overselling, copied QR values and email outages.
- Pass when the [free journey](TESTING_STRATEGY.md) works across three roles, concurrent demand stays within capacity, one scan wins, cancellation revokes access and history, inbox, profile and organizer roster agree after reload.

**Recommended first milestone ends here.** Run a controlled free-event pilot after security and privacy review. Keep payments disabled.

## 4 · Paid booking in TEST

- Depends on 3. Needs Razorpay test key pair, webhook secret, HTTPS endpoint and minute-capable scheduling.
- Approve hold duration, pricing disclosures, capture behavior, late-charge treatment and refund terms. Risks include reordered callbacks, unknown provider outcomes and double refunds.
- Pass when sandbox capture, abandonment, expiry, late payment, webhook replay and full refund match the ledger. Verify a live key is rejected without making a charge.

## 5 · Full account and operations experience

- Depends on 3 for account features and 4 for financial analytics. Needs existing sandbox integrations and reviewed export access. No new provider.
- Decide review policy, export fields, complaint escalation, notification preferences and reporting definitions. Risks include data leakage and inflated revenue.
- Pass when wishlist, attended reviews, settings, exports, case resolution, category management, payment investigation and role dashboards work end to end. Verify charts against known ledger fixtures and test every [page](ROUTES_AND_PAGES.md).

## 6 · Release readiness

- Depends on 5. Needs controlled Vercel and Supabase release access, domain DNS, verified sender, monitoring and backup permissions. Razorpay remains TEST in isolation.
- Approve privacy retention, support ownership, availability targets, tax and invoice handling, merchant responsibility, settlements and launch budget. Risks include outages, unrecoverable migrations and unresolved financial obligations.
- Pass when accessibility, security, load, restore and rollback checks have evidence, alerts reach the responsible operator and outstanding high-severity findings are resolved. Disable test checkout on public production. Live payment activation requires a separate explicit decision and reviewed change.

## Approval order

Approve phases 0–3 and their proposed defaults first. Resolve commercial policy before phase 4, moderation and analytics before phase 5, and release obligations before phase 6. Approval of this plan does not authorize live payments.
