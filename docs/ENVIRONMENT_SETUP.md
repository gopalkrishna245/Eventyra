# Eventyra | Proposed environment setup

Local setup is documented in the [README](../README.md). This document describes the approved architecture baseline. The lockfile takes precedence for installed versions. The [Phase 6 release readiness runbook](RELEASE_READINESS.md) describes verified local release checks and the remaining hosted configuration.

## Compatibility baseline

Propose Node.js 24 LTS, npm with a committed lockfile, Next.js 16 App Router, React and React DOM 19.2, strict TypeScript 5.9, Tailwind CSS 4 and Prisma ORM 7 with matching client and PostgreSQL driver adapter. Target Supabase PostgreSQL 17 where available. Select supported patched releases within each line at phase 0.

Use Auth.js via next-auth 4.24.15 as the stable reference. The [v4 package manifest](https://raw.githubusercontent.com/nextauthjs/next-auth/v4/packages/next-auth/package.json) includes Next.js 16 and [v4 initialization](https://next-auth.js.org/configuration/initialization) documents App Router handlers. The [newer installation guide](https://authjs.dev/getting-started/installation) calls for a beta. Keep v4 conventions together and check maintenance and advisories before locking.

Candidate companion lines are React Hook Form 7 with compatible resolvers, Zod 4, Motion 12, Recharts 3, Vitest 4 and Playwright 1. Use current stable React 19-compatible Lucide and shadcn/ui components. Review generated component sources. Prefer documented HTTPS provider APIs or maintained stable server SDKs. Pin exact versions only after peer resolution, security review, clean build, authentication and database smoke tests. This is a compatibility proposal, not a tested lockfile.

Reference checks cover [Next.js installation](https://nextjs.org/docs/app/getting-started/installation), [Prisma runtime requirements](https://www.prisma.io/docs/orm/v7/reference/system-requirements) and [Supabase Prisma connections](https://supabase.com/docs/guides/database/prisma).

## Configuration inventory

| Proposed server variables | Provisioning and validation |
|---|---|
| DATABASE_URL, DIRECT_URL | Supabase transaction pooler for Vercel runtime, direct or session connection for trusted migrations only. Use provider dashboard strings, TLS and separate roles. Validate adapter pooling and transaction behavior. |
| NEXTAUTH_URL, NEXTAUTH_SECRET | Canonical environment origin and high-entropy v4 session secret. Allowlist preview origins individually. |
| TICKET_KEY, TICKET_KEY_VERSION | Random 32-byte authenticated encryption key and rotation identifier. Retain protected older keys until expiry. |
| CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET | Separate media environment and restricted server uploads. Test draft access and deletion. |
| RESEND_API_KEY, EMAIL_FROM | Restricted sending key and approved sender. Route nonproduction delivery only to controlled addresses. |
| PAYMENTS_ENABLED, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET | Default off. Allow rzp_test_ prefix only. Use distinct webhook signing secret. Subscribe to capture, failed payment and refund lifecycle events. |
| CRON_SECRET, RATE_LIMIT_SECRET | Independent random secrets for job authorization and hashed abuse-control keys. |
| TEST_DATABASE_URL | Disposable test database only. Guard against production host and database before any fixture reset. |

No secret gets a NEXT_PUBLIC_ prefix. Supply checkout key ID through the authorized order response. Keep local values in ignored environment files and hosted secrets in scoped Vercel configuration. Commit names and safe defaults only after approval. Never paste keys in issues or chat.

## Setup order after approval

1. Establish development, disposable CI, protected staging and production isolation. Use the same PostgreSQL major locally and remotely. Configure runtime grants and connection budgets against maximum concurrent functions.
2. Lock dependencies, validate environment at startup, generate Prisma client and review migrations. Run production migrations once from trusted CI. Never run development schema resets against shared databases.
3. Configure Auth.js origins, Resend DNS verification and Cloudinary restrictions. Provision the first admin through a one-time audited process. Require second factor before public access.
4. Configure a protected scheduler and measure job lag. [Vercel Cron limits](https://vercel.com/docs/cron-jobs/usage-and-pricing) restrict Hobby to daily execution. Budget for Pro or an authenticated external minute scheduler for timely background processing.
5. In staging only, register the HTTPS Razorpay webhook, verify raw-body delivery and complete the [sandbox gates](TESTING_STRATEGY.md). Keep test payments disabled on public production.
6. Confirm region, DNS, TLS, log redaction, alerts, backups and restore access. Document key owners, rotation procedure and rollback contact before release.
