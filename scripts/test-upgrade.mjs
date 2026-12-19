import assert from "node:assert/strict";
import { Client } from "pg";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const source = new URL(process.env.TEST_DATABASE_URL);
if (!["127.0.0.1", "localhost"].includes(source.hostname) || source.pathname !== "/eventora_test" || source.search || source.hash) {
  throw new Error("Use the isolated local eventora_test instance.");
}
const id = randomUUID().replaceAll("-", "");
const upgrade = "eventora_upgrade_" + id;
const snapshot = "eventora_restore_" + id;
const root = resolve(".local");
mkdirSync(root, { recursive: true });
const work = mkdtempSync(join(root, "upgrade-"));
const migrations = join(work, "migrations");
mkdirSync(migrations);
const prior = readdirSync("prisma/migrations", { withFileTypes: true }).filter((entry) =>
  entry.isDirectory() && entry.name < "20261217000700_release_indexes");
for (const entry of prior) cpSync(join("prisma/migrations", entry.name), join(migrations, entry.name), { recursive: true });
cpSync("prisma/migrations/migration_lock.toml", join(migrations, "migration_lock.toml"));
const config = join(work, "prisma.config.ts");
writeFileSync(config, 'import { defineConfig } from "prisma/config";\nexport default defineConfig({schema:"' +
  resolve("prisma/schema.prisma").replaceAll("\\", "/") + '", migrations:{path:"' + migrations.replaceAll("\\", "/") +
  '"}, datasource:{url:process.env.DIRECT_URL}});\n');
const admin = new Client({ connectionString: source.href });

function dbUrl(dbName) {
  const url = new URL(source.href); url.pathname = "/" + dbName; return url;
}
function migrate(dbName, old = false) {
  const url = dbUrl(dbName);
  url.searchParams.set("schema", "eventora");
  execFileSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy", ...(old ? ["--config", config] : [])],
    { env: { ...process.env, DIRECT_URL: url.href }, stdio: "inherit" });
}

const user = randomUUID();
const event = randomUUID();
const booking = randomUUID();
async function connect(name, work) {
  const db = new Client({ connectionString: dbUrl(name).href });
  await db.connect();
  try { return await work(db); } finally { await db.end(); }
}

await admin.connect();
const created = [];
try {
  await admin.query(`CREATE DATABASE "${upgrade}"`);
  created.push(upgrade);
  await admin.query(`ALTER DATABASE "${upgrade}" SET timezone TO 'UTC'`);
  migrate(upgrade, true);
  await connect(upgrade, async (db) => {
    const organizer = randomUUID(), tier = randomUUID(), item = randomUUID(), guest = randomUUID();
    await db.query(`INSERT INTO eventora.users(id,email,name,"passwordHash",role,"verifiedAt","updatedAt") VALUES($1,'restore-fixture@example.test','Restore Fixture','disposable','ORGANIZER',now(),now())`, [user]);
    await db.query(`INSERT INTO eventora.organizer_profiles(id,"userId","businessName",contact,status,"updatedAt") VALUES($1,$2,'Restore Fixture','restore-fixture@example.test','APPROVED',now())`, [organizer,user]);
    await db.query(`INSERT INTO eventora.events(id,"organizerId","categoryId",slug,title,description,schedule,venue,address,city,"startsAt","endsAt",capacity,status,"updatedAt")
      VALUES($1::uuid,$2,'ad880022-bd4e-4e8b-b68d-c2565b8d3004',$1::uuid::text,'Restore event','Disposable fixture','Schedule','Hall','Address','Pune',now()+interval '1 day',now()+interval '2 days',10,'PUBLISHED',now())`, [event,organizer]);
    await db.query(`INSERT INTO eventora.ticket_types(id,"eventId",name,capacity,"saleStart","saleEnd") VALUES($1,$2,'Free',10,now()-interval '1 day',now()+interval '1 day')`, [tier,event]);
    await db.query(`INSERT INTO eventora.bookings(id,"userId","eventId",reference,"requestKey","requestHash",status,"confirmedAt","termsVersion")
      VALUES($1,$2,$3,'RESTORE-FIXTURE',$4,'fixture','CONFIRMED',now(),'free-v1')`, [booking,user,event,randomUUID()]);
    await db.query(`INSERT INTO eventora.booking_items(id,"bookingId","ticketTypeId",quantity,"tierNameSnapshot") VALUES($1,$2,$3,1,'Free')`, [item,booking,tier]);
    await db.query(`INSERT INTO eventora.booking_guests(id,"bookingItemId",ordinal,"attendeeName") VALUES($1,$2,1,'Fixture guest')`, [guest,item]);
    await db.query(`INSERT INTO eventora.digital_tickets(id,"guestId","tokenDigest","encryptedToken") VALUES($1,$2,$3,'fixture-only')`, [randomUUID(),guest,randomUUID()]);
  });
  // Physical database copy in this disposable server, prior to the release migration.
  await admin.query(`CREATE DATABASE "${snapshot}" TEMPLATE "${upgrade}"`);
  created.push(snapshot);
  await admin.query(`ALTER DATABASE "${snapshot}" SET timezone TO 'UTC'`);
  const read = (name) => connect(name, async (db) => {
    const row = (await db.query(`SELECT b.reference,b.status,b."totalPaise",t."tokenDigest"
      FROM eventora.bookings b JOIN eventora.booking_items i ON i."bookingId"=b.id
      JOIN eventora.booking_guests g ON g."bookingItemId"=i.id JOIN eventora.digital_tickets t ON t."guestId"=g.id WHERE b.id=$1`, [booking])).rows[0];
    assert.ok(row);
    return row;
  });
  const before = await read(snapshot);
  migrate(upgrade);
  assert.deepEqual(await read(upgrade), before);
  await connect(upgrade, (db) => db.query("UPDATE eventora.events SET title='Changed only in upgraded copy' WHERE id=$1",[event]));
  await connect(snapshot, async (db) => {
    assert.equal((await db.query("SELECT title FROM eventora.events WHERE id=$1",[event])).rows[0].title, "Restore event");
  });
  migrate(snapshot);
  assert.deepEqual(await read(snapshot), before);
  console.log("Phase 5 fixture upgraded and isolated pre-upgrade database copy restored and re-upgraded successfully.");
} finally {
  // Drop only the two uniquely named databases created by this test.
  for (const name of created.reverse()) await admin.query(`DROP DATABASE "${name}"`);
  await admin.end();
}
