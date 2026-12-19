import { Client } from "pg";
import { readFileSync } from "node:fs";

const url = new URL(process.env.DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(url.hostname) || url.pathname !== "/eventora_test" || url.username !== "postgres") {
  throw new Error("Expected the local disposable test database.");
}
const db = new Client({ connectionString: url.href });
await db.connect();
try {
  await db.query("CREATE ROLE identity_test LOGIN PASSWORD 'identity_test'");
  await db.query(readFileSync("scripts/grant-identity.sql", "utf8").replaceAll(':"runtime_role"', "identity_test"));
  await db.query(readFileSync("scripts/grant-catalog.sql", "utf8").replaceAll(':"runtime_role"', "identity_test"));
  await db.query(readFileSync("scripts/grant-admission.sql", "utf8").replaceAll(':"runtime_role"', "identity_test"));
  await db.query(readFileSync("scripts/grant-payments.sql", "utf8").replaceAll(':"runtime_role"', "identity_test"));
  await db.query(readFileSync("scripts/grant-operations.sql", "utf8").replaceAll(':"runtime_role"', "identity_test"));
  await db.query(readFileSync("scripts/grant-release.sql", "utf8").replaceAll(':"runtime_role"', "identity_test"));
} finally {
  await db.end();
}
