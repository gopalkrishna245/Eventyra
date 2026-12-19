# Eventyra | Page inventory

Each listed path is a page. Expand paths relative to the group prefix. Dynamic segments use brackets. Dashboards share a responsive shell and role switcher. Every page loader and mutation checks access independently.

| Prefix and audience | Pages | Main task |
|---|---|---|
| Public | /, /explore, /events/[slug] | Home discovery, filtered results, event details with gallery, venue time, organizer, reviews, pricing, save and report |
| Public | /about, /contact, /terms, /privacy | Platform information, support and policy disclosures |
| Public auth | /login, /register, /verify-email, /forgot-password, /reset-password | Sign in, create and verify account, request and complete recovery |
| Verified buyer | /checkout/[eventId], /checkout/result/[bookingId] | Select tiers, name attendees, accept terms, confirm free or open test checkout and poll authoritative status |
| /account | /account (dashboard), /bookings, /bookings/[id], /tickets, /tickets/[id] | Upcoming events, history, receipt, cancellation, refund status and private QR |
| /account | /wishlist, /notifications, /profile, /organizer-application | Saved events, inbox, personal details and preferences, application and decision |
| /organizer | /organizer (dashboard), /events, /events/new, /events/[id]/edit, /events/[id]/tickets | Owned catalog, draft editor, banner, venue, schedule, tier allocation and submission |
| /organizer | /bookings, /bookings/[id], /events/[id]/attendees, /events/[id]/check-in | Registration search, order detail, CSV export, camera and manual admission |
| /organizer | /analytics, /settings | Event and date comparisons, organization contact and preferences |
| /admin | /admin (dashboard), /users, /users/[id], /organizers, /organizers/[id] | Platform overview, user status, application review and organizer access |
| /admin | /event-approvals, /events, /events/[id], /categories | Moderation queue, listing history, publish, reject, pause, cancel and taxonomy |
| /admin | /bookings, /bookings/[id], /payments, /reports, /reports/[id] | Transaction investigation, refund exceptions, contact requests and complaints |
| /admin | /analytics, /settings, /audit | Platform trends, personal admin settings and sensitive action history |

## Navigation and exceptional states

- Preserve explore query and scroll on back. Login uses validated same-origin return paths. Signed-out users can inspect prices before login. An unverified account can access verification and logout.
- Application status links to rejection reasons and resubmission. Only approved active owners enter organizer pages. Show submitted drafts read-only. Conflict on stale edits offers reload.
- One booking detail URL survives refresh, email delays and payment redirects. Show pending verification, expired, confirmed, cancelled and refund states separately. Never show a success ticket from browser callback data.
- Anonymous protected requests redirect to login. Wrong role shows access denied. Foreign private IDs and unpublished public listings return generic 404. Provide route-level loading, no results, sold-out, unavailable, offline and retry views. Hide unreleased routes and reject their server actions.
