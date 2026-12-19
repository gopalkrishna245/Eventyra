# Phase 5 | Account and operations

Apply the operations migration and [grant-operations.sql](../scripts/grant-operations.sql) to the existing private Eventyra database schema. The application role can write wishlist, review, category and complaint records through server-side role checks. Use the existing audited operator process for administrator enrollment.

## Account and reviews

Verified customers can save published events, remove saved events, inspect booking history and notifications, change their display name, choose a light, dark or system appearance, and control transactional booking emails. Saved listings that become unavailable show a generic record that can still be removed. Password recovery continues through verified email. Admin devices use the existing authenticator enrollment and recovery procedure.

Review eligibility is one review per booking-holder account and event, after the event has ended and at least one named guest on that account's booking was checked in. Ratings are 1–5 with a descriptive review. Reviews enter a pending moderation queue. Administrators publish or hide reviews with a recorded reason. Edits return reviews to pending and require another decision. Public reviews display the Verified attendee label and omit account email and name.

## Organizer and administrator work areas

The responsive workspaces link to role-specific pages. Organizer settings allow editing the organization contact and personal email preference. The approved organization name remains associated with its approval and changes can be raised with support. Organizer booking lists and details are scoped to owned events. Ticket management reports confirmed, held and available capacity by tier.

Attendee export is an authenticated, owner-scoped CSV download from the roster. It includes booking reference, attendee name, tier, booking status, admission status and check-in time. It excludes email, phone, payment credentials and QR payloads. Spreadsheet formula prefixes are neutralized and cells are quoted. Each export records its row count in the audit log. Downloads are limited to 50,000 rows per request and can use the roster name search.

Administrator lists support user and organizer lookup, event review, categories, booking and payment investigation, report cases, review moderation, audit history and analytics. Category names can be created, renamed, archived or restored with an audit reason. Rename preserves the slug. Categories with upcoming approved, paused or submitted events cannot be archived until their listings are withdrawn or end. Case states are open, in review, escalated and resolved. Escalated cases remain in the internal operations queue; assignment, reopening and resolution are recorded with the administrator's note. External support communication remains an operator responsibility.

## Analytics definitions

Use IST reporting dates, inclusive of the selected end date. The default range is the last 30 calendar days. Valid custom ranges contain at most 366 days. Organizer reports include only owned events and can filter to an individual event. The admin view is platform-wide.

- Confirmed bookings and places are historical confirmations, grouped by confirmedAt, including confirmations that subsequently cancelled. Current confirmed places are separately labelled on organizer overview and roster.
- Admissions count unique CheckIn records by scannedAt.
- Gross TEST captures are verified INR captured amounts including surplus charges and captures subsequently refunded. Failed, authorized-only and held payments do not count.
- Completed TEST refunds are successful local refund records by completedAt. Net recorded TEST collections equals gross minus reconciled refunds for the window. Refunds can occur on later days, producing negative daily net. Review exceptions and external provider refunds against the Razorpay test ledger before interpreting totals.
- These figures describe recorded test transactions and do not represent settlements, fees, revenue owed to organizers, tax or payouts.

Separate SQL aggregates prevent multi-tier bookings, multiple guests and payment attempts from multiplying financial totals. Recharts displays daily trends with a corresponding data table. Known ledger fixtures check organizer scoping, transaction date and amount definitions.

## Verification

Run npm run check and npm run test:e2e. The disposable database browser suite (npm run test:identity) includes wishlist, attended review moderation, theme and preference persistence, organizer contact changes, attendee CSV protection, category lifecycle, case resolution, audit, payment investigation, date-filtered analytics and role-specific route checks. Test provider credentials are simulated. See [release readiness](RELEASE_READINESS.md) for Phase 6 verification and outstanding hosted launch decisions.

