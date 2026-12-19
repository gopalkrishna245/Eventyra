import assert from "node:assert/strict";
import { Client } from "pg";
import { execFileSync } from "node:child_process";

const url = new URL(process.env.TEST_DATABASE_URL);
if (!["localhost","127.0.0.1"].includes(url.hostname) || url.pathname !== "/eventora_test") throw new Error("Expected disposable database.");
const db = new Client({ connectionString: url.href });
await db.connect();
const created = [];
try {
  for (const role of ["anon", "authenticated", "service_role"]) {
    const found = await db.query("SELECT 1 FROM pg_roles WHERE rolname=$1", [role]);
    if (!found.rowCount) { await db.query(`CREATE ROLE "${role}" NOLOGIN`); created.push(role); }
    await db.query(`SET ROLE "${role}"`);
    try { await assert.rejects(db.query("SELECT id FROM eventora.users LIMIT 1"), /permission denied/); }
    finally { await db.query("RESET ROLE"); }
  }
  const runtime = new URL(url.href);
  runtime.username = "identity_test"; runtime.password = "identity_test";
  execFileSync(process.execPath, ["--conditions=react-server","--import","tsx","scripts/check-runtime-security.ts"],
    { env: { ...process.env, DATABASE_URL: runtime.href }, stdio: "inherit" });
  const client = new Client({ connectionString: runtime.href });
  await client.connect();
  try {
    await assert.rejects(client.query("DELETE FROM eventora.audit_logs WHERE false"), /permission denied/);
    await assert.rejects(client.query("UPDATE eventora.users SET \"mfaSecret\"=NULL WHERE false"), /permission denied/);
  } finally { await client.end(); }
  console.log("Public role denials and append-only audit / restricted MFA write checks passed.");
} finally {
  for (const role of created) await db.query(`DROP ROLE "${role}"`);
  await db.end();
}
