import "server-only";
import { database } from "./db";

export async function purgeEphemeralRecords() {
  const db = database();
  const buckets = await db.$executeRaw`
    WITH due AS (SELECT key FROM eventora.rate_limit_buckets WHERE "expiresAt" < clock_timestamp() - interval '1 day'
      ORDER BY "expiresAt" LIMIT 1000 FOR UPDATE SKIP LOCKED)
    DELETE FROM eventora.rate_limit_buckets WHERE key IN (SELECT key FROM due)`;
  const tokens = await db.$executeRaw`
    WITH due AS (SELECT id FROM eventora.account_tokens WHERE "expiresAt" < clock_timestamp() - interval '7 days'
      ORDER BY "expiresAt" LIMIT 1000 FOR UPDATE SKIP LOCKED)
    DELETE FROM eventora.account_tokens WHERE id IN (SELECT id FROM due)`;
  return { buckets, tokens };
}
