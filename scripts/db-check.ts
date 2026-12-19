import { database } from "../src/server/db";

async function check() {
  const db = database();
  try {
    await db.foundation.findUniqueOrThrow({ where: { id: 1 } });
    const [access] = await db.$queryRaw<{ unsafe: boolean; timezone: string }[]>`
      SELECT has_schema_privilege('eventora', 'CREATE')
        OR has_table_privilege('eventora.foundation', 'INSERT,UPDATE,DELETE,TRUNCATE')
        OR (SELECT rolsuper OR rolbypassrls FROM pg_roles WHERE rolname = current_user)
        AS unsafe, current_setting('TimeZone') AS timezone`;
    if (!access || access.unsafe || !["UTC", "Etc/UTC"].includes(access.timezone)) throw new Error();
    console.log("Foundation readable with restricted privileges and UTC timestamps.");
  } finally {
    await db.$disconnect();
  }
}

check().catch(() => {
  console.error("Database check failed. Check runtime credentials, migration, UTC timezone and grants.");
  process.exitCode = 1;
});
