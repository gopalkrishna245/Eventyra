# Eventyra | Product requirements

Planning baseline for approval. The repository started empty. All behavior below is proposed. Start with [delivery gates](IMPLEMENTATION_ROADMAP.md) and [page inventory](ROUTES_AND_PAGES.md).

## First release candidate

Prove the entire free admission journey at one Indian venue. A verified customer applies to organize, an admin approves the application, the organizer drafts an event with a banner and ticket tiers, and an admin publishes it. A second customer finds the event, books available places and receives individual QR tickets. The organizer admits each holder once. Both sides see the same confirmed count after refresh.

Include registration, recovery, suspension, account details, booking history, transactional notifications, event reporting and a basic admin review queue. Hide paid tiers and unfinished navigation until their gates pass. This milestone validates inventory and door operations before accepting payment risk.

## Complete scope and observable outcomes

| Actor | Required outcome |
|---|---|
| Visitor | Search published events by title, venue or city. Combine category, local date, price and location filters, share the URL, inspect schedule, imagery, availability and terms. Read About and contact support. |
| Customer | Maintain profile and preferences, save events, select multiple tiers for one event, see the authoritative total, book free or paid places, recover pending purchases, view history, tickets and notifications, report events and review attended events. |
| Organizer | Retain customer access. Apply with identity and contact details, see decisions and reasons, manage owned drafts, banners, venue, dates, sale windows and capacity. Submit revisions, track orders, export attendees, check in guests and compare attendance and revenue. |
| Admin | See platform totals and trends, search users, review organizers and events, manage categories and listings, suspend and restore accounts, investigate bookings and payments, resolve complaints and track refund exceptions with a reason and audit record. |

## Proposed product boundaries

- India first, INR paise, English, physical venues, general admission, one scheduled occurrence per listing. Display venue time with zone. Default Asia/Kolkata. Store instants in UTC.
- Require a verified account for checkout. One purchaser holds all tickets, with an attendee name per ticket. No guest checkout, resale, transfers, offline scanning or reserved seats in the initial scope.
- Ten-minute paid hold, maximum six places per customer per event including active holds. No hidden fees. Display full inclusive price before confirmation. Obtain tax, invoice, merchant and organizer settlement decisions before paid release.
- Proposed terms allow full free booking cancellation before start. Paid sales are final for voluntary changes subject to applicable obligations. Organizer cancellation voids unused admission and triggers full original-method refunds for captured orders. Escalate postponements, partial attendance and disputes to support. Show terms before purchase and retain the accepted version.
- Razorpay TEST only. No live charges, automated organizer payouts or live-key configuration authorized.

## Release quality

Target WCAG 2.2 AA, keyboard completion, responsive light and dark views, real database metrics and clear empty, retry and permission states. Proposed performance budgets at the mobile 75th percentile are LCP ≤2.5 s, INP ≤200 ms and CLS ≤0.1. Verify against field data when available. No production demo identities or fabricated metrics. Every release requires negative access tests and a recovery path for partial failures.
