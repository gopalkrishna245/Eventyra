import { database } from "../src/server/db";

const db = database();
async function check() {
  const [row] = await db.$queryRaw<{ unsafe: boolean; missingRls: bigint; exposed: bigint; missingPolicy: bigint; timezone: string }[]>`
    SELECT
      (has_schema_privilege('eventora', 'CREATE') OR has_table_privilege('eventora.audit_logs', 'UPDATE,DELETE,TRUNCATE')
       OR has_column_privilege('eventora.users','mfaSecret','UPDATE') OR
       (SELECT rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb FROM pg_roles WHERE rolname = current_user)
       OR EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
         WHERE n.nspname='eventora' AND c.relkind='r' AND pg_has_role(c.relowner,'MEMBER'))) AS unsafe,
      (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='eventora'
       AND c.relkind='r' AND c.relname <> '_prisma_migrations' AND NOT c.relrowsecurity) AS "missingRls",
      (SELECT count(*) FROM pg_roles WHERE rolname IN ('anon','authenticated','service_role')
       AND has_schema_privilege(oid,'eventora','USAGE,CREATE')) AS exposed,
      (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='eventora'
       AND c.relkind='r' AND c.relname NOT IN ('_prisma_migrations','foundation') AND NOT EXISTS
         (SELECT 1 FROM pg_policies p WHERE p.schemaname='eventora' AND p.tablename=c.relname
          AND p.policyname='eventora_runtime_access' AND current_user = ANY(p.roles))) AS "missingPolicy",
      current_setting('TimeZone') AS timezone`;
  if (!row || row.unsafe || Number(row.missingRls) || Number(row.exposed) || Number(row.missingPolicy) ||
      !["UTC", "Etc/UTC"].includes(row.timezone)) throw new Error("Database release security check failed.");
  if (await db.foundation.count() !== 1) throw new Error("Foundation inaccessible.");
  console.log("Database release security check passed: UTC, private schema, RLS, explicit runtime policies and restricted audit/MFA grants.");
}
check().catch(() => { console.error("Database release security check failed. Review schema grants, owner roles, RLS policies and time zone."); process.exitCode = 1; })
  .finally(() => db.$disconnect());
