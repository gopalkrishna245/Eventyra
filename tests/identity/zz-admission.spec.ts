import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync, unlinkSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { test, expect, type Page } from "@playwright/test";
import { Client } from "pg";
import { hash } from "@node-rs/argon2";

const password = "disposable admission test password";
async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/account$/);
}
async function fixture() {
  const db = new Client({ connectionString: process.env.TEST_DATABASE_URL });
  await db.connect();
  const secret = await hash(password);
  const host = randomUUID(), buyer = randomUUID(), other = randomUUID(), organizer = randomUUID();
  const event = randomUUID(), tier = randomUUID(), raceEvent = randomUUID(), raceTier = randomUUID();
  const buyers = Array.from({ length: 100 }, () => randomUUID());
  try {
    for (const [id, email, role] of [[host, "admission-host@test.example", "ORGANIZER"], [buyer, "buyer@test.example", "CUSTOMER"], [other, "other@test.example", "CUSTOMER"],
      ...buyers.map((id) => [id, id + "@race.test", "CUSTOMER"])]) {
      await db.query('INSERT INTO eventora.users (id,email,name,"passwordHash",role,"verifiedAt","updatedAt") VALUES ($1,$2,$2,$3,$4,now(),now())', [id, email, secret, role]);
    }
    await db.query(`INSERT INTO eventora.organizer_profiles (id,"userId","businessName",contact,status,"updatedAt")
      VALUES ($1,$2,'Admission Events','admission-host@test.example','APPROVED',now())`, [organizer, host]);
    for (const [eventId, tierId, title, capacity] of [[event, tier, "Community admission test", 3], [raceEvent, raceTier, "Concurrent admission test", 10]]) {
      await db.query(`INSERT INTO eventora.events (id,"organizerId","categoryId",slug,title,description,schedule,venue,address,city,"startsAt","endsAt",capacity,status,"updatedAt")
        VALUES ($1::uuid,$2,'ad880022-bd4e-4e8b-b68d-c2565b8d3004',$1::uuid::text,$3,'Admission fixture','Doors open','Hall','Venue address','Pune',now()+interval '30 minutes',now()+interval '2 hours',$4,'PUBLISHED',now())`,
        [eventId, organizer, title, capacity]);
      await db.query(`INSERT INTO eventora.ticket_types(id,"eventId",name,capacity,"saleStart","saleEnd")
        VALUES ($1,$2,'General',$3,now()-interval '1 hour',now()+interval '20 minutes')`, [tierId, eventId, capacity]);
    }
  } finally { await db.end(); }
  return { host, buyer, organizer, event, raceEvent, raceTier, buyers };
}

async function book(page: Page, id: string, name: string) {
  await page.goto("/events/" + id);
  await page.getByRole("link", { name: "Book free tickets" }).click();
  await expect(page).toHaveURL("/checkout/" + id);
  await page.getByLabel("Attendee name").fill(name);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Confirm free booking" }).click();
  await expect(page.getByText("Booking confirmed", { exact: true })).toBeVisible();
  return new URL(page.url()).pathname;
}

test("free booking, private QR, cancellation, roster, duplicate scans and mail worker", async ({ page, browser, baseURL }) => {
  const data = await fixture();
  const race = execFileSync(process.execPath, ["--conditions=react-server", "--import", "tsx", "tests/identity/admission-race.ts",
    data.raceEvent, data.raceTier, data.organizer, data.host, ...data.buyers], { env: process.env, timeout: 45_000 });
  console.log(race.toString().trim());
  await login(page, "buyer@test.example");
  const cancelled = await book(page, data.event, "Cancelled Guest");
  await page.getByRole("link", { name: "View ticket", exact: true }).click();
  await expect(page.getByRole("img", { name: "Private admission QR code" })).toBeVisible();
  const qr = (await page.getByRole("img", { name: "Private admission QR code" }).getAttribute("src"))!;
  expect((await page.request.get(qr)).status()).toBe(200);
  const other = await browser.newPage({ baseURL });
  await login(other, "other@test.example");
  expect((await other.request.get(qr)).status()).toBe(404);
  expect((await other.goto(cancelled))?.status()).toBe(404);
  await page.goto(cancelled);
  await page.getByRole("button", { name: "Cancel entire booking" }).click();
  await expect(page.getByText("Booking cancelled", { exact: true })).toBeVisible();
  expect((await page.request.get(qr)).status()).toBe(404);

  const active = await book(page, data.event, "Door Guest");
  await page.getByRole("link", { name: "View ticket", exact: true }).click();
  await page.getByText("Manual admission code").click();
  const code = (await page.locator("code").textContent())!;
  const host = await browser.newPage({ baseURL });
  await login(host, "admission-host@test.example");
  await host.goto("/organizer/events/" + data.event + "/check-in");
  await host.getByLabel("Admission code").fill(code);
  await host.getByRole("button", { name: "Verify admission" }).click();
  await expect(host.getByRole("status")).toContainText("Admitted.");
  await host.getByLabel("Admission code").fill(code);
  await host.getByRole("button", { name: "Verify admission" }).click();
  await expect(host.getByRole("status")).toContainText("Already checked in.");
  await host.goto("/organizer/events/" + data.event + "/attendees");
  await expect(host.getByRole("heading", { name: "Door Guest" })).toBeVisible();
  await expect(host.getByText(/Admitted ·/)).toBeVisible();
  await page.goto(active);
  await expect(page.getByRole("button", { name: "Cancel entire booking" })).toHaveCount(0);
  await page.goto("/account/notifications");
  await expect(page.getByText(/has been cancelled/)).toBeVisible();
  const unread = page.getByRole("button", { name: "Mark as read" });
  const unreadCount = await unread.count();
  await unread.first().click();
  await expect(unread).toHaveCount(unreadCount - 1);
  await page.goto("/account/profile");
  await page.getByLabel("Name", { exact: true }).fill("Updated Buyer");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("status")).toContainText("saved");
  await page.goto("/account");
  await expect(page.getByRole("heading", { name: "Updated Buyer" })).toBeVisible();
  expect((await page.request.get("/api/internal/booking-mail")).status()).toBe(401);
  expect((await page.request.get("/api/internal/health")).status()).toBe(401);
  const auth = { authorization: "Bearer " + process.env.CRON_SECRET };
  const failure = process.env.IDENTITY_TEST_INBOX! + ".fail-mail";
  writeFileSync(failure, "provider unavailable");
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      expect((await page.request.get("/api/internal/booking-mail", { headers: auth })).status()).toBe(200);
    }
    const db = new Client({ connectionString: process.env.TEST_DATABASE_URL });
    await db.connect();
    try {
      const row = await db.query("SELECT count(*)::int AS count FROM eventora.outbox_jobs WHERE state='PENDING' AND \"lastErrorCode\"='MAIL_DELIVERY'");
      expect(row.rows[0].count).toBeGreaterThan(0);
      await db.query("UPDATE eventora.outbox_jobs SET \"nextRunAt\"=now()-interval '6 minutes' WHERE state='PENDING' AND \"lastErrorCode\"='MAIL_DELIVERY'");
      const health = await page.request.get("/api/internal/health", { headers: auth });
      expect(health.status()).toBe(503);
      expect((await health.json()).queue.overdueMail).toBeGreaterThan(0);
    } finally { await db.end(); }
  } finally { unlinkSync(failure); }
  for (let attempt = 0; attempt < 3; attempt++) {
    const responses = await Promise.all([page.request.get("/api/internal/booking-mail", { headers: auth }),
      page.request.get("/api/internal/booking-mail", { headers: auth })]);
    for (const response of responses) expect(response.status()).toBe(200);
  }
  const messages = readFileSync(process.env.IDENTITY_TEST_INBOX!, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line));
  expect(messages.filter((message) => message.to[0] === "buyer@test.example" && message.subject === "Eventyra · Booking confirmed")).toHaveLength(1);
  expect(messages.filter((message) => message.to[0] === "buyer@test.example" && message.subject === "Eventyra · Booking cancelled")).toHaveLength(1);
  const db = new Client({ connectionString: process.env.TEST_DATABASE_URL });
  await db.connect();
  try {
    await db.query(`INSERT INTO eventora.rate_limit_buckets(key,count,"expiresAt") VALUES
      ('release-expired',1,now()-interval '2 days'),('release-recent',1,now()-interval '1 hour')`);
    await db.query(`INSERT INTO eventora.account_tokens(id,"userId",digest,purpose,"expiresAt")
      SELECT gen_random_uuid(),id,digest,'RESET',now()-age FROM eventora.users
      CROSS JOIN (VALUES ('release-expired',interval '8 days'),('release-recent',interval '1 day')) AS fixtures(digest,age)
      WHERE email='buyer@test.example'`);
    expect((await page.request.get("/api/internal/jobs")).status()).toBe(401);
    const maintenance = await page.request.get("/api/internal/jobs", { headers: auth });
    expect(maintenance.status()).toBe(200);
    expect((await maintenance.json()).maintenance).toMatchObject({ buckets: 1, tokens: 1 });
    expect((await db.query("SELECT key FROM eventora.rate_limit_buckets WHERE key LIKE 'release-%'")).rows).toEqual([{ key: "release-recent" }]);
    expect((await db.query("SELECT digest FROM eventora.account_tokens WHERE digest LIKE 'release-%'")).rows).toEqual([{ digest: "release-recent" }]);
    expect((await page.request.get("/api/internal/health", { headers: auth })).status()).toBe(200);
  } finally { await db.end(); }
});
