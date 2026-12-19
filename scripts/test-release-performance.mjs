import assert from "node:assert/strict";
import { Client } from "pg";
import { randomUUID } from "node:crypto";

const url = new URL(process.env.TEST_DATABASE_URL);
if (!["localhost","127.0.0.1"].includes(url.hostname) || url.pathname !== "/eventora_test") throw new Error("Expected disposable local database.");
const db = new Client({ connectionString: url.href });
await db.connect();
try {
  const user = randomUUID(), organizer = randomUUID();
  await db.query(`INSERT INTO eventora.users(id,email,name,"passwordHash",role,"verifiedAt","updatedAt") VALUES($1,'performance-fixture@example.test','Performance fixture','fixture','ORGANIZER',now(),now())`, [user]);
  await db.query(`INSERT INTO eventora.organizer_profiles(id,"userId","businessName",contact,status,"updatedAt") VALUES($1,$2,'Performance fixture','performance-fixture@example.test','APPROVED',now())`, [organizer,user]);
  await db.query(`INSERT INTO eventora.events(id,"organizerId","categoryId",slug,title,description,schedule,venue,address,city,"startsAt","endsAt",capacity,status,"updatedAt")
    SELECT gen_random_uuid(),$1::uuid,'ad880022-bd4e-4e8b-b68d-c2565b8d3004','perf-'||i,
    CASE WHEN i=10000 THEN 'Rare discovery needle' ELSE 'Community listing '||i END,
    'Disposable performance fixture','Doors open','Hall','Venue address','Pune',
    now()+interval '7 days'+i*interval '1 minute',now()+interval '8 days'+i*interval '1 minute',100,'PUBLISHED',now()
    FROM generate_series(1,15000) AS i`, [organizer]);
  await db.query("ANALYZE eventora.events");
  const runtime = new URL(url.href); runtime.username = "identity_test"; runtime.password = "identity_test";
  const client = new Client({ connectionString: runtime.href });
  await client.connect();
  try {
    const query = `SELECT id,title,"startsAt" FROM eventora.events WHERE status='PUBLISHED' AND "startsAt">now()
      AND (title ILIKE $1 OR venue ILIKE $1 OR city ILIKE $1) ORDER BY "startsAt",id LIMIT 13`;
    const result = await client.query(query, ["%Rare discovery needle%"]);
    assert.equal(result.rowCount,1);
    const plan = (await client.query("EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) " + query, ["%Rare discovery needle%"])).rows[0]["QUERY PLAN"][0];
    console.log(JSON.stringify({ rows: 15000, matches: result.rowCount, executionMs: plan["Execution Time"], planningMs: plan["Planning Time"],
      trigramIndexUsed: JSON.stringify(plan.Plan).includes("trgm_idx") }));
    assert.ok(plan["Execution Time"] < 250, "Selective discovery exceeded local 250 ms database query budget.");
  } finally { await client.end(); }
} finally { await db.end(); }
