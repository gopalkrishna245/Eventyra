# Eventyra

Eventyra includes identity, event discovery, free admission, Razorpay TEST payments and role-specific operations. The [identity setup](docs/IDENTITY_OPERATIONS.md) covers administrator enrollment and roles. The [catalog setup](docs/CATALOG_OPERATIONS.md) covers Cloudinary and moderation. The [admission setup](docs/ADMISSION_OPERATIONS.md) covers check-in, encryption and scheduled email. The [test payment setup](docs/TEST_PAYMENT_OPERATIONS.md) covers reservations and refunds. The [operations guide](docs/OPERATIONS_GUIDE.md) covers account features, exports, moderation and analytics.

The [release readiness runbook](docs/RELEASE_READINESS.md) covers Phase 6 verification, environment validation, runtime database security, monitoring, backups and rollback.

## Hosted private pilot

- [Production](https://eventyra.vercel.app) is a protected pilot requiring Vercel Authentication. Payments are disabled, and the Resend test sender is limited to the verified account email until a custom sending domain is configured.
- [Staging](https://eventyra-staging.vercel.app) uses a separate protected project and database.
- The production Vercel project is connected to this GitHub repository. Pushes to `main` trigger automatic production builds and deployments using the project's protected environment configuration. Review changes and run `npm run check` before pushing. Database migrations are applied separately using the trusted migration environment.

## Local development

Use Node 24 and npm 11. From the repository root run `npm ci`, then `npm run dev`. Open [localhost:3000](http://localhost:3000). The preview needs no secrets. On Windows use npm.cmd when PowerShell blocks npm.ps1.

| Command | Purpose |
|---|---|
| npm run check | Validate Prisma, lint, generate types, type-check, run Vitest and build production assets |
| npm audit | Review the full dependency tree |
| npx playwright install chromium firefox webkit | Install the supported test browsers |
| npm run test:e2e | Run desktop light and narrow dark smoke tests after the build. Leave port 3198 free. Set BROWSER_CHANNEL to msedge to use installed Edge. |
| npm run db:deploy | Apply reviewed migrations using DIRECT_URL in a trusted environment |
| npm run db:check | Read the marker and reject excessive runtime privileges using DATABASE_URL after Prisma generation |
| npm run release:env | Validate hosted environment settings without printing secrets |
| npm run release:db | Verify restricted runtime grants, schema isolation, RLS and UTC |

The [CI workflow](.github/workflows/foundation.yml) runs against a fresh PostgreSQL 17 service. To reproduce the database test locally, set TEST_DATABASE_URL to an empty local database named eventora_test with temporary role creation rights. After generating Prisma Client, run `node scripts/test-migrations.mjs`. It applies the baseline, rolls back a marker mutation, reapplies migrations and reads through a temporary restricted login. The test leaves the schema in place and refuses an existing one. Use a new disposable database per run.

## Supabase and Vercel handoff

1. Use an isolated development project. Keep the eventora schema outside Data API exposed schemas. Use a migration login allowed to create the schema. Supply DIRECT_URL to the migration job only, with schema=eventora and sslmode=verify-full on the direct or session connection. URL-encode credentials and trust the provider CA.
2. Apply migrations and the ordered runtime grants in the release readiness runbook. Provision a separate non-owner login without superuser, role creation, schema creation or RLS bypass rights. Keep migration history private.
3. Use the transaction pooler with sslmode=verify-full for DATABASE_URL. Use an ignored .env locally, starting with [.env.example](.env.example). Run the restricted check from a trusted environment. Pool maximum is three per application instance. Review against project quotas before increasing concurrency.
4. Configure Vercel preview with Node 24, npm ci and npm run build. No migration credential belongs in Vercel. Verify the preview URL, then run the read-only check in a protected preview job against the same database. The static page by itself does not prove database connectivity.
5. Rehearse restoring the preceding preview and verify its checks before promotion. Keep compatible additive migrations in place on application rollback. Rehearse database restore independently.

## Dependency decisions

The [lockfile](package-lock.json) pins the working tree. Strict peer resolution is enabled. Prisma 7.10.1 config pins an affected Effect version, so package.json overrides that dependency to 3.22.6. Reassess the override on Prisma upgrades. ESLint 10 uses the Next and React Hooks plugins directly because the full preset pulls plugins requiring ESLint 9. Auth.js, Recharts, the provider adapters and browser tooling are included in the release verification suite.

See the [roadmap](docs/IMPLEMENTATION_ROADMAP.md) and [environment plan](docs/ENVIRONMENT_SETUP.md).
