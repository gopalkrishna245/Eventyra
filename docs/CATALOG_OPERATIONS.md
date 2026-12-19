# Phase 2 catalog operations

Apply the catalog migration with the migration connection, then run [grant-catalog.sql](../scripts/grant-catalog.sql) for the existing application login. The migration seeds seven categories in the private eventora schema. Configure CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET for a separate Cloudinary sandbox. Organizers can save and submit a listing with no banner. Banner upload requires the sandbox credentials.

## Review flow

1. An approved organizer opens My events and creates a draft. The editor supports one venue and occurrence in India, one banner and up to ten free tiers. Times use IST and persist as UTC instants. Ticket allocations must fit within venue capacity and tier sale windows must close by the event start.
2. The organizer adds a banner and descriptive alt text, then submits. Only owners can see drafts. Submitted records are read-only in the organizer editor.
3. An admin reviews the event and makes a version-checked decision with a reason. Rejecting sends the event back for revision. To revise a published listing, an admin returns it to draft and the organizer resubmits. Publish, reject, pause, return and cancel are audited.
4. A published event appears on the homepage and in Explore. Filters combine title, venue or city search with a city, category, inclusive IST dates and rupee price range. Discovery lists upcoming events. Past published event details remain readable by link.
5. Verified users can report an event. Contact requests are accepted from the public. Admins can read both in Reports and contact requests and pause a reported listing from its review page.

## Image handling

Uploads are decoded with a pixel limit, converted to WebP and stored in Cloudinary as authenticated assets. The app serves images through a same-origin route after a fresh access check. This adds an application request for each banner and allows pausing or revoking visibility without exposing a reusable Cloudinary delivery link. Failed asset cleanup writes the random asset ID to logs. Operators can compare orphan IDs against eventora.event_images before removing them in Cloudinary.

The homepage photo was generated with the built-in ImageGen tool and saved as [eventora-courtyard.webp](../public/images/eventora-courtyard.webp).

> Photorealistic editorial photograph for an Indian event discovery site, widescreen 3:2 composition. Blue-hour outdoor live music festival in a contemporary Indian city courtyard, viewed from behind a stylish young adult crowd, indigo twilight, restrained violet stage lighting and warm amber string lights, atmospheric and inviting, subtle grain, realistic people and details. Visual focus on the right, dark quiet negative space on the left for a website headline. No text, no lettering, no recognizable performer, no logos.

## Verification

Run `npm run check`, `npm run test:e2e` and the disposable database browser suite under `npm run test:identity`. The browser suite intercepts Cloudinary and Resend traffic in the test process. A hosted test should upload and replace an authorized sandbox image, confirm that the public image route works after publication, then pause the event and verify the same route returns 404.

The editor and moderation use Next.js Server Actions. Categories are migration-managed in this phase. Contact requests and reports are stored for operator review. Resolution workflow and outbound replies remain part of later operations work.
