# Eventyra | Phase 6 release readiness

The website was renamed from Eventora to Eventyra. Existing deployment projects, database schema and configuration identifiers retain their original names so the hosted environments and stored data remain connected.

Production promotion requires the owner's final review. The release candidate is free-admission capable; Razorpay remains TEST-only in isolated staging. This runbook assumes separate development, staging and production databases, sender configuration, media accounts and secrets.

## Release checks and database access

1. From a clean checkout with Node 24, run `npm ci`, `npm audit`, `npm run check` and `npx playwright install chromium firefox webkit`. Run the CI workflow against a disposable PostgreSQL 17 database and review every failed or skipped check.
2. Take a verified pre-migration backup. Set `DIRECT_URL` only in the trusted migration environment and run `npm run db:deploy`. For new databases provision a non-owner login with no superuser, schema creation, role creation or RLS bypass privileges. Supply its name as the `runtime_role` psql variable. Run the following grant scripts in order as migration owner, using `psql -v ON_ERROR_STOP=1 -v runtime_role=eventora_app -f <script>` through the authorized migration connection.

   - `scripts/grant-identity.sql`
   - `scripts/grant-catalog.sql`
   - `scripts/grant-admission.sql`
   - `scripts/grant-payments.sql`
   - `scripts/grant-operations.sql`
   - `scripts/grant-release.sql`

3. Exclude `eventora` from Supabase Data API exposed schemas. Set `DATABASE_URL` to the restricted runtime connection with verified TLS and a small pool. Run `npm run db:check` and `npm run release:db` using that connection. RLS limits direct access to the application role; authenticated ownership and role checks remain in the server services. Foundation and migration history retain their separate access rules. The runtime role must have UTC timezone configured. Review the private schema permissions after every migration. See [Supabase Data API security](https://supabase.com/docs/guides/api/securing-your-api).
4. Configure protected Vercel preview with scoped secrets and a stable HTTPS origin, using `.env.example` as the variable inventory. Set `EVENTORA_REQUIRE_CONFIG=true` and run `npm run release:env` in the same environment. Configure a verified Resend sender, restricted Cloudinary account, and strong independent secrets. Set `PAYMENTS_ENABLED=false` and leave all Razorpay variables empty for the public production target.
5. In protected staging, test with `CSP_REPORT_ONLY=true` briefly and review the redacted CSP directive logs. Set it back to `false` for enforcement and repeat the application and provider journeys. Production startup refuses report-only and payment configuration. Sessions created before Phase 6 require a fresh login due to the session-bound token change. Security headers make application HTML dynamic and private; cache immutable static assets separately.

## Monitoring, job operations and incident response

On a minute-capable scheduler, use HTTPS GET on `/api/internal/booking-mail` and `/api/internal/jobs` with `Authorization: Bearer <CRON_SECRET>`. Configure a separate health probe at `/api/internal/health` with the same authorization. Protect the secret in the scheduler. Job calls are idempotent or lease work with bounded batch sizes. They return counts and generic errors. The health probe returns 503 for overdue work beyond five minutes, failed jobs or payment exceptions, an unavailable database, or a non-UTC connection. A healthy probe returns 200. Retried jobs can recover after a provider outage; manually failed work and payment exceptions need an audited support decision before replay.

Configure external uptime and error monitoring of the canonical URL, scheduler failures, the health endpoint and database connection saturation. Assign an operator and backup, alert destination and escalation procedure. Induce a test alert in staging and confirm receipt and recovery. Review CSP alerts for unexpected script origins, and review payment exceptions only in TEST staging. Keep logs free of request bodies, credentials, QR payloads and personal data.

Maintenance deletes expired account tokens older than seven days and hashed rate-limit buckets older than one day, in bounded batches. Determine the approved retention and deletion schedule for accounts, attendee information, exports, audit and financial records separately; obtain review before public launch.

## Backup and rollback drill

1. Configure and review Supabase backups and recovery retention. Record the recovery point, restore targets, operator contacts and maximum acceptable downtime and data loss. Use a separate restricted staging project for restore testing. Verify record counts, recent booking and ticket records, constraints, key availability, runtime grants, worker health and operator access after restore. Keep the backup encrypted and access-restricted. See [Supabase backups](https://supabase.com/docs/guides/platform/backups).
2. In staging, keep the preceding verified Vercel deployment available. Apply the additive migration and grants, deploy the release candidate and complete the smoke checks. Rehearse rollback to that preceding deployment with [Vercel instant rollback](https://vercel.com/docs/instant-rollback). Confirm the prior application accepts the upgraded schema and the runtime role's permissions.
3. If a release regresses, stop promotion, disable affected external scheduling if needed, preserve evidence and roll back the application. The additive Phase 6 indexes and access controls can remain after compatibility is confirmed. Restore the database to a separate project only after an authorized recovery decision and reconciliation of writes since the backup. In TEST staging reconcile captures, refunds and webhook receipts before resuming processing.

## Local evidence and final hosted gates

The CI workflow includes fresh and repeated migration, Phase 5 fixture upgrade and isolated pre-upgrade copy restore, SQL grant checks, dependency audit, unit tests, browser journeys and a 15,000-listing query benchmark. Local browser tests use synthetic data and provider doubles. The local restore uses a PostgreSQL database copy, and local lab vitals use simulated mobile network and CPU throttling.

| Local check | Result |
|---|---|
| Prisma validation, strict TypeScript, ESLint, optimized Next.js build | Passed |
| Vitest | 21 passed |
| Dependency audit | Zero reported vulnerabilities |
| Fresh and repeated migrations, Phase 5 upgrade and isolated restore | Passed |
| Restricted role, public role denials, UTC, audit immutability and MFA grant checks | Passed |
| Chromium report-only CSP public desktop and mobile | 4 passed, 2 lab-specific skips |
| Chromium enforced CSP public desktop and mobile | 5 passed, 1 desktop lab skip |
| Firefox and WebKit public desktop and mobile | 4 passed in each, Chromium lab skipped |
| Chromium, Firefox and WebKit full application journeys and representative role dashboard accessibility scans | 6 passed in each browser, 18 total |
| Mail outage, retry, concurrent worker leasing, health degradation and recovery, expiry maintenance | Passed |

The public access checks evaluate keyboard skip navigation, enforced nonce policies, framing protections and axe WCAG rules on home and login. The WebKit test accommodates browser hyperlink focus preferences. A manual physical-device and assistive-technology review is part of the hosted gate.

Across five release runs on the Windows workstation, each 100-buyer race for 10 places confirmed exactly 10 places. The recorded p95 ranged from 1,453 ms to 2,744 ms, including concurrent test processes. The final 15,000-listing selective SQL query under the restricted runtime role returned one result in 20.152 ms, below the 250 ms local budget. An earlier run measured 23.236 ms. PostgreSQL selected a non-trigram plan for this fixture. Assess actual query plans again with hosted catalog distributions. In the Chromium mobile lab, simulated loading and typing produced a 936 ms LCP, 24 ms INP and 0 CLS. These timings describe the local environment. Production field percentiles await representative traffic.

Before production promotion, record results from the protected hosted environment for each outstanding gate:

| Gate | Required evidence |
|---|---|
| Hosting and database | HTTPS preview, verified TLS, restricted role and private schema, environment validation, connection budget and staging migration |
| Provider and device integration | Real Resend test inbox, private Cloudinary upload/access/delete, HTTPS camera check-in on physical devices, isolated Razorpay TEST checkout and refund/webhook evidence |
| Performance and accessibility | Staging load at agreed concurrency, measured endpoint latency and error rates, mobile lab and field vitals when representative traffic exists, manual keyboard and assistive technology review |
| Operations | Accountable operator, alert receipt/recovery, scheduler health, backup restore to a separate project and Vercel rollback drill |
| Launch decisions | Privacy and retention approval, support owner, SLO/RPO/RTO, region/DNS, launch budget, and commercial terms and tax/invoice/settlement obligations before any future paid launch |

The final review must approve the free-only production configuration and remaining hosted evidence. No production deployment or live payment activation is part of Phase 6.

At local review, no Eventyra runtime or migration connection was configured. The connected Supabase account contained an empty project with PostgreSQL 17, but its intended environment was unspecified. No hosted schema, project setting, deployment, sender, scheduler or alert destination was changed. Identify the dedicated staging target before applying the hosted runbook.

## Hosted provisioning progress · 18 December 2026

The owner approved a personal, non-commercial free-event pilot on free tiers where available, designated the existing Supabase project for production, and approved an independent staging project and restricted database roles. Both Vercel projects are configured for Next.js, Node 24 and `npm ci`. Staging has Vercel Authentication enabled for all deployments. Payment configuration is disabled in both projects.

| Environment | Supabase | Assigned Vercel domain |
|---|---|---|
| Staging | `cqhqwuzvofusnsnunnne` | `https://eventyra-staging.vercel.app` |
| Production | `wxoclmaojtzmwwbdxcua` | `https://eventyra.vercel.app` (protected private pilot) |

- All seven Prisma migrations completed on both databases. The ordered role-grant scripts and RLS policies committed. The migration role owns the application schema and the runtime role has scoped grants without schema creation or RLS bypass privileges.
- The foundation and runtime security checks passed using each restricted pooler login with verified TLS. Supabase security checks reported zero warning-or-critical findings in both projects. The official public Supabase Root 2021 CA is included in the server deployment trace. Its verified SHA-256 fingerprint is `80:70:25:AD:50:D4:ED:21:9D:2C:9C:7D:29:9C:00:4F:82:4E:B0:0C:F7:F6:5A:FE:F6:07:D0:7B:72:E6:CA:FA`. It is downloaded from the URL defined in the [Supabase Studio source](https://github.com/supabase/supabase/blob/master/apps/studio/hooks/custom-content/custom-content.json).
- The separate runtime database URLs, independent generated application secrets, canonical HTTPS origins and release flags are configured in Vercel. Sensitive values are stored as Secret variables. The local optimized build, strict types, lint and 21 unit tests passed again with the deployment configuration and CA tracing.
- The owner selected a protected private staging pilot with the Resend test sender and approved a free claimable Cloudinary staging environment. Public production remains gated on a verified sending domain and separate provider credentials.

## Hosted pilot verification · 19 December 2026

- Eventyra branding is deployed in protected staging. Both branded Vercel addresses were assigned, and the canonical `NEXTAUTH_URL` values were updated in their respective projects. Staging deployment `dpl_3CUdNTwTUJCrtccYfxs9avzfcX9R` reached `READY`, and homepage, login and organizer account navigation were verified at the new staging hostname. The production domain is reserved for future deployment. The staging site requires Vercel Authentication; hosted journey checks use an authenticated browser. Payments remain disabled in both configurations.
- A sending-only Resend credential was configured as a sensitive staging secret. The real verification email from the staging test sender was delivered, the recipient's email was verified, and the customer account signed in. Arbitrary-recipient delivery and production sending remain blocked until the sending domain is verified.
- The staging Cloudinary authenticated upload and removal were exercised successfully. The stage organizer's banner upload completed and its database-backed image reference appeared, but the hosted browser could not load its image. The test banner was removed. Claiming the environment and verifying private media delivery remain outstanding.
- Manual browser checks passed for public navigation, discovery, account registration and verification, administrator MFA, organizer application and approval, event draft creation and submission, administrator publication, free checkout, cancellation, rebooking, private QR issuance, and organizer attendee roster. Both bookings totaled ₹0.00. The cancelled ticket appeared as void in the roster. Early admission was rejected according to the configured event window. The valid ticket was admitted during the event window at the new Eventyra hostname, a repeated entry was rejected as already checked in, and the roster and analytics each recorded one admission. The TEST payment ledger remained zero. Synthetic fixtures are isolated to private staging.
- Minute-capable job scheduling and alert receipt, hosted recovery and rollback drills, physical-device camera and accessibility checks, and remaining provider verification are pending public promotion.

## Subsequent provider verification

- The owner confirmed a custom sending domain has not been purchased yet. The existing protected staging pilot uses Resend's test sender for the verified account address. To enable public account verification, password reset and booking mail, add and verify the future owned sending domain in Resend, create a separate sending-only key, and configure the production `EMAIL_FROM` and `RESEND_API_KEY` in Vercel. No source changes are required for that switch.
- A repeat staging Cloudinary test uploaded an authenticated WebP and confirmed deletion, but unsigned and signed delivery each returned HTTP 401 with `ACL deny`, including a versioned signed URL. The staging environment claim must be completed and access retested.
- The existing, separate Cloudinary account is configured for future production. A dedicated Media Library User key was confirmed by the owner and assigned the Manager role for the application folder. An authenticated upload succeeded, unsigned delivery returned HTTP 401, signed delivery returned HTTP 200, and deletion succeeded. Only the scoped application credential was stored as sensitive production Vercel variables. Uploads now specify the folder explicitly to honor the restricted key's access.
- The updated staging build `dpl_26D9tKrT2grQBCTg8jDfmXy8DjJq` reached `READY` with Vercel Authentication enforced and its hosted event page verified. Prisma validation, strict TypeScript, ESLint, all 21 unit tests and the optimized build passed. Chromium desktop/mobile checks produced five passes and one intentional desktop-only lab skip. The mobile lab recorded 908 ms LCP, 24 ms INP and zero CLS.

## Protected production pilot · 19 December 2026

- The owner approved a private pilot on `https://eventyra.vercel.app` using the Resend test sender until a custom domain is verified. Vercel Authentication was enabled for all deployment domains before publishing, and deployment `dpl_76NC45eRoFQZisN9VWQcENQd7f87` reached `READY` with protection enabled. An anonymous HTTPS request returned a redirect to the authentication gate. The authenticated browser rendered the production homepage, category navigation and initially empty catalog.
- A separate sending-only Resend credential is stored as a sensitive production variable. A real pilot verification email was delivered, its confirmation URL used the branded production domain, and the verified account signed in. A password reset was requested for the owner to set their own credential.
- Production `PAYMENTS_ENABLED` is explicitly false and CSP enforcement is active. Razorpay secrets are absent. The public launch and the outstanding operational readiness gates remain pending; the private-pilot test sender can deliver only to the verified account address.
