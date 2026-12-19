# Phase 1 identity operations

## Setup

1. Copy .env.example to your ignored .env file. Set NEXTAUTH_URL to the exact browser origin, including the port in local development. Set independent random secrets for NEXTAUTH_SECRET and RATE_LIMIT_SECRET. Set ADMIN_MFA_KEY to 32 random bytes encoded in base64. Store hosted values in the deployment secret manager.
2. Apply the Prisma migrations using DIRECT_URL. Keep eventora outside the Supabase Data API schemas. Grant the separate application login privileges with [grant-identity.sql](../scripts/grant-identity.sql). Keep that login out of owner roles. Use verified TLS and the pooler conventions in the README.
3. Configure an authorized Resend sender and scoped key. Register at /register and verify the email using the original password. Mailbox owners can also recover an unverified account by completing password recovery. Email requests acknowledge eligibility generically. Delivery runs after the response and uses a five-second provider timeout. If delivery fails, use the verification resend or recovery page. Check redacted application logs and provider delivery logs. Current delivery has no durable retry queue.
4. Open /account/organizer-application to apply. Admins use /admin/organizers to approve, reject or revoke. Rejected applicants can resubmit. Promotion, rejection and revocation invalidate the existing session. /admin/users allows suspension and restoration with an audited reason. Restoration requires signing in again.

## Administrator enrollment and recovery

Use a verified active customer account. Generate a random base32 TOTP seed of at least 20 bytes in an approved secret manager and enroll it in the account holder's authenticator as a six-digit, 30-second SHA-1 TOTP. Supply ADMIN_EMAIL, ADMIN_TOTP_SECRET and ADMIN_CHANGE_REASON to the trusted operator process through its environment. Override DATABASE_URL for that process with a privileged operator connection and run `npm run admin:provision`. Use a short-lived operator shell and remove the seed from its environment afterward. The command encrypts the seed, audits the change and revokes existing sessions. For a lost device, verify the operator's identity through the organization, then provision a fresh seed with a recovery reason. Password recovery leaves the authenticator requirement active.

Keep ADMIN_MFA_KEY backed up securely. If it must be replaced, coordinate re-enrollment because existing seeds require the original key. Privileged routes read the current database role and session version on every request. Account endpoints use Auth.js or same-origin Next.js Server Actions.

## Verification and maintenance

Run `npm run check` and `npm run test:e2e` after building. The identity suite runs with `npm run test:identity` after applying migrations to a disposable local PostgreSQL database and granting the test login. CI configures the database and ephemeral secrets. Its test-only fetch interception captures mail without sending it. Hosted checks require a verified sender and test recipient.

The fixed-window rate limiter uses a trusted Vercel header on Vercel. Other deployments share the fallback IP bucket until a trusted proxy integration is configured. Schedule privileged deletion of expired rate-limit buckets and old consumed or expired account tokens according to the approved retention policy. Keep audit logs append-only from the application role.

Webpack is used for production builds because Turbopack could not create PostgreSQL dependency junctions in the Windows workspace. Review this setting when upgrading Next.js.
