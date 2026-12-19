import { Client } from "pg";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";

const url = new URL(process.env.TEST_DATABASE_URL);
if (!["127.0.0.1", "localhost"].includes(url.hostname) ||
    url.pathname !== "/eventora_test" || url.search || url.hash) {
  throw new Error("Use a disposable local eventora_test database.");
}
const admin = new Client({ connectionString: url.href });
const role = "probe_" + randomUUID().replaceAll("-", "");
const password = randomUUID();
const run = (file, args, env) => execFileSync(process.execPath, [file, ...args], {
  stdio: "inherit", env: { ...process.env, ...env },
});
await admin.connect();
try {
  const existing = await admin.query("SELECT to_regnamespace('eventora') AS schema");
  if (existing.rows[0].schema) throw new Error("Expected an empty test database");
  await admin.query("ALTER DATABASE eventora_test SET timezone TO 'UTC'");
  const direct = { DIRECT_URL: url.href + "?schema=eventora" };
  const migrate = () => run("node_modules/prisma/build/index.js", ["migrate", "deploy"], direct);
  migrate();
  await admin.query("BEGIN");
  await admin.query("UPDATE eventora.foundation SET \"createdAt\" = '2000-01-01'");
  await admin.query("ROLLBACK");
  migrate();
  const { rows } = await admin.query('SELECT "createdAt" FROM eventora.foundation');
  if (rows.length !== 1 || rows[0].createdAt.getUTCFullYear() === 2000) throw new Error("Rollback failed");
  await admin.query(`CREATE ROLE ${role} LOGIN PASSWORD '${password}'`);
  try {
    await admin.query(`GRANT USAGE ON SCHEMA eventora TO ${role}`);
    await admin.query(`GRANT SELECT ON eventora.foundation TO ${role}`);
    url.username = role;
    url.password = password;
    run("--conditions=react-server", ["--import", "tsx", "scripts/db-check.ts"], {
      DATABASE_URL: url.href, DIRECT_URL: "",
    });
  } finally {
    await admin.query(`REVOKE SELECT ON eventora.foundation FROM ${role}`);
    await admin.query(`REVOKE USAGE ON SCHEMA eventora FROM ${role}`);
    await admin.query(`DROP ROLE ${role}`);
  }
} finally {
  await admin.end();
}
