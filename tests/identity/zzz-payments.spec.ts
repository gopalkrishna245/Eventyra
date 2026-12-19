import { createHmac, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { Client } from "pg";
import { hash } from "@node-rs/argon2";
import { Secret, TOTP } from "otpauth";

const credential = "disposable payment test password";
const file = () => process.env.IDENTITY_TEST_INBOX! + ".razorpay.json";
type State = { orders: { id: string; receipt: string; amount: number }[]; payments: Array<{
  id: string; order_id: string; amount: number; currency: string; status: string; captured: boolean; amount_refunded: number;
}>; refunds: { id: string; payment_id: string; amount: number; currency: string; status: string; receipt: string }[];
  orderPosts: number; refundPosts: number; loseOrderResponse: boolean; loseRefundResponse: boolean };
const state = (): State => existsSync(file()) ? JSON.parse(readFileSync(file(), "utf8")) :
  { orders: [], payments: [], refunds: [], orderPosts: 0, refundPosts: 0, loseOrderResponse: false, loseRefundResponse: false };
function update(work: (value: State) => void) {
  const value = state(); work(value); writeFileSync(file(), JSON.stringify(value)); return value;
}
function signature(secret: string, value: string) { return createHmac("sha256", secret).update(value).digest("hex"); }
const callback = (order: string, payment: string) => ({
  razorpay_order_id: order, razorpay_payment_id: payment, razorpay_signature: signature("test-secret", order + "|" + payment),
});
async function paymentHeaders(page: Page, origin: string) {
  const response = await page.request.get("/api/v1/csrf");
  expect(response.status()).toBe(200);
  return { origin, "x-eventora-csrf": (await response.json()).token as string };
}
const providerPayment = (order: string, status = "captured", amount = 25000) => ({
  id: "pay_" + randomUUID().replaceAll("-", ""), order_id: order, amount, currency: "INR", status,
  captured: status === "captured", amount_refunded: 0,
});

async function sql(work: (db: Client) => Promise<void>) {
  const db = new Client({ connectionString: process.env.TEST_DATABASE_URL });
  await db.connect();
  try { await work(db); } finally { await db.end(); }
}
async function fixtures() {
  const host = randomUUID(), buyer = randomUUID(), other = randomUUID(), admin = randomUUID(), organizer = randomUUID();
  const event = randomUUID(), expiryEvent = randomUUID(), raceEvent = randomUUID();
  const password = await hash(credential);
  await sql(async (db) => {
    for (const [id, email, role] of [[host, "pay-host@test.example", "ORGANIZER"], [buyer, "pay-buyer@test.example", "CUSTOMER"],
      [other, "pay-other@test.example", "CUSTOMER"], [admin, "pay-admin@test.example", "CUSTOMER"]]) {
      await db.query('INSERT INTO eventora.users (id,email,name,"passwordHash",role,"verifiedAt","updatedAt") VALUES ($1,$2,$2,$3,$4,now(),now())', [id, email, password, role]);
    }
    await db.query(`INSERT INTO eventora.organizer_profiles (id,"userId","businessName",contact,status,"updatedAt") VALUES ($1,$2,'Test Payments','pay-host@test.example','APPROVED',now())`, [organizer, host]);
    for (const [id, title] of [[event, "Paid test event"], [expiryEvent, "Expired test event"], [raceEvent, "Concurrent paid test event"]]) {
      await db.query(`INSERT INTO eventora.events(id,"organizerId","categoryId",slug,title,description,schedule,venue,address,city,"startsAt","endsAt",capacity,status,"updatedAt")
        VALUES($1::uuid,$2,'ad880022-bd4e-4e8b-b68d-c2565b8d3004',$1::uuid::text,$3,'Payment fixture','Doors open','Hall','Venue address','Pune',now()+interval '2 hours',now()+interval '3 hours',1,'PUBLISHED',now())`, [id, organizer, title]);
      await db.query(`INSERT INTO eventora.ticket_types(id,"eventId",name,capacity,"pricePaise","saleStart","saleEnd")
        VALUES ($1,$2,'General',1,25000,now()-interval '1 hour',now()+interval '1 hour')`, [randomUUID(), id]);
    }
  });
  return { event, expiryEvent, raceEvent };
}

async function login(page: Page, email: string, otp?: string) {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(credential);
  if (otp) await page.getByLabel(/Authenticator code/).fill(otp);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/account$/);
}
async function reserve(page: Page, event: string) {
  await page.goto("/events/" + event);
  await page.getByRole("link", { name: "Book tickets" }).click();
  await page.getByLabel("Attendee name").fill("Test Guest");
  await page.getByRole("checkbox").check();
  await expect(page.getByText(/Total ₹250/)).toBeVisible();
  await page.getByRole("button", { name: "Reserve and pay in TEST mode" }).click();
  await expect(page.getByText(/Reservation held/)).toBeVisible();
  const id = new URL(page.url()).pathname.split("/").at(-1)!;
  return { id, path: "/account/bookings/" + id, order: "/api/v1/bookings/" + id + "/order", verify: "/api/v1/bookings/" + id + "/verify" };
}
async function webhook(page: Page, event: string, providerOrder: string, payment: string, eventId = "evt_" + randomUUID()) {
  const raw = JSON.stringify({ event, payload: { payment: { entity: { id: payment, order_id: providerOrder } } } });
  return page.request.post("/api/v1/webhooks/razorpay", { data: raw, headers: {
    "content-type": "application/json", "x-razorpay-event-id": eventId, "x-razorpay-signature": signature("test-webhook-secret", raw),
  } });
}
async function jobs(page: Page) {
  const response = await page.request.get("/api/internal/jobs", { headers: { authorization: "Bearer " + process.env.CRON_SECRET } });
  expect(response.status()).toBe(200);
}

test("test checkout verifies capture, releases holds, reconciles lost responses and refunds", async ({ page, browser, baseURL }) => {
  test.setTimeout(180_000);
  // Never attempt a request with a live-mode key, even with the enable flag set.
  const guard = execFileSync(process.execPath, ["--conditions=react-server", "--import", "tsx", "-e",
    "const {razorpayConfig}=require('./src/server/razorpay');try{razorpayConfig();process.exit(1)}catch{console.log('blocked')}"],
    { env: { ...process.env, RAZORPAY_KEY_ID: "rzp_live_invalid", RAZORPAY_KEY_SECRET: "fake" } });
  expect(guard.toString()).toContain("blocked");
  const { event, expiryEvent, raceEvent } = await fixtures();
  await login(page, "pay-buyer@test.example");
  const other = await browser.newPage({ baseURL });
  await login(other, "pay-other@test.example");
  const held = await reserve(page, event);
  await expect(page.getByRole("link", { name: "View ticket" })).toHaveCount(0);
  await other.goto("/checkout/" + event);
  await expect(other.getByText("No places are available right now.")).toBeVisible();
  expect((await page.request.post(held.order, { headers: { origin: baseURL! } })).status()).toBe(403);
  const buyerHeaders = await paymentHeaders(page, baseURL!);
  const otherHeaders = await paymentHeaders(other, baseURL!);
  expect((await other.request.post(held.order, { headers: buyerHeaders })).status()).toBe(403);
  expect((await other.request.post(held.order, { headers: otherHeaders })).status()).toBe(404);
  expect((await page.request.post(held.order, { headers: { ...buyerHeaders, origin: "https://other.test" } })).status()).toBe(403);

  // Intercept the browser Checkout script in isolation, then verify the actual server-issued order options.
  await page.route("https://checkout.razorpay.com/v1/checkout.js", (route) => route.fulfill({
    contentType: "application/javascript",
    body: "window.Razorpay=class {constructor(options){window.testCheckout=options}on(){}open(){window.checkoutOpened=true}};"
  }));
  await page.getByRole("button", { name: "Pay in TEST mode" }).click();
  await expect.poll(() => page.evaluate(() => Boolean((window as Window & { checkoutOpened?: boolean }).checkoutOpened))).toBeTruthy();
  const options = await page.evaluate(() => (window as Window & { testCheckout?: { order_id: string; amount: number; key: string } }).testCheckout!);
  expect(options.key).toMatch(/^rzp_test_/);
  expect(options.amount).toBe(25000);
  const firstOrder = options.order_id;
  const orderAgain = await page.request.post(held.order, { headers: buyerHeaders });
  expect((await orderAgain.json()).orderId).toBe(firstOrder);
  expect(state().orderPosts).toBe(1);
  const pay = providerPayment(firstOrder, "authorized");
  update((value) => value.payments.push(pay));
  expect((await page.request.post(held.verify, { headers: buyerHeaders, data: { ...callback(firstOrder, pay.id), razorpay_signature: "0".repeat(64) } })).status()).toBe(400);
  expect((await page.request.post(held.verify, { headers: buyerHeaders, data: callback(firstOrder, pay.id) })).status()).toBe(202);
  await page.reload();
  await expect(page.getByText(/Reservation held/)).toBeVisible();
  await expect(page.getByRole("link", { name: "View ticket" })).toHaveCount(0);
  const failed = providerPayment(firstOrder, "failed");
  update((value) => value.payments.push(failed));
  expect((await webhook(page, "payment.failed", firstOrder, failed.id)).status()).toBe(204);
  await jobs(page);
  await page.reload();
  await expect(page.getByText(/failed · INR/)).toBeVisible();
  await expect(page.getByRole("link", { name: "View ticket" })).toHaveCount(0);
  update((value) => { const item = value.payments.find((p) => p.id === pay.id)!; item.status = "captured"; item.captured = true; });
  const webhookId = "evt_" + randomUUID();
  expect((await webhook(page, "payment.captured", firstOrder, pay.id, webhookId)).status()).toBe(204);
  expect((await webhook(page, "payment.captured", firstOrder, pay.id, webhookId)).status()).toBe(204);
  expect((await webhook(page, "payment.authorized", firstOrder, pay.id, webhookId)).status()).toBe(409);
  expect((await page.request.post("/api/v1/webhooks/razorpay", { data: "{}", headers: {
    "content-type": "application/json", "x-razorpay-event-id": "evt_invalid", "x-razorpay-signature": "0".repeat(64),
  } })).status()).toBe(401);
  await Promise.all([jobs(page), page.request.post(held.verify, { headers: buyerHeaders, data: callback(firstOrder, pay.id) })]);
  await page.reload();
  await expect(page.getByText("Booking confirmed", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "View ticket", exact: true })).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Cancel entire booking" })).toHaveCount(0);
  const surplus = providerPayment(firstOrder);
  update((value) => value.payments.push(surplus));
  expect((await webhook(page, "payment.captured", firstOrder, surplus.id)).status()).toBe(204);
  await jobs(page);
  await page.reload();
  await expect(page.getByRole("link", { name: "View ticket", exact: true })).toHaveCount(1);
  expect(state().refunds.filter((refund) => refund.payment_id === surplus.id)).toHaveLength(1);

  const adminPage = await browser.newPage({ baseURL });
  const seed = new Secret({ size: 20 });
  execFileSync(process.execPath, ["--conditions=react-server", "--import", "tsx", "scripts/provision-admin.ts"], {
    env: { ...process.env, DATABASE_URL: process.env.TEST_DATABASE_URL, ADMIN_EMAIL: "pay-admin@test.example",
      ADMIN_TOTP_SECRET: seed.base32, ADMIN_CHANGE_REASON: "Test payment operator" },
  });
  await login(adminPage, "pay-admin@test.example", new TOTP({ secret: seed }).generate());
  await adminPage.goto("/admin/events/" + event);
  await adminPage.getByLabel("Decision reason").fill("Test event cancelled");
  await adminPage.getByRole("button", { name: "Cancel event" }).click();
  await expect(adminPage.getByText("Last review: Test event cancelled")).toBeVisible();
  update((value) => { value.loseRefundResponse = true; });
  await jobs(page);
  await page.reload();
  await expect(page.getByText("Booking cancelled", { exact: true })).toBeVisible();
  expect(state().refunds.filter((refund) => refund.payment_id === pay.id)).toHaveLength(1);

  // An order accepted by the gateway but lost by the client is discovered by receipt.
  const expiring = await reserve(page, expiryEvent);
  update((value) => { value.loseOrderResponse = true; });
  expect((await page.request.post(expiring.order, { headers: buyerHeaders })).status()).toBe(202);
  const posts = state().orderPosts;
  await sql(async (db) => { await db.query('UPDATE eventora.payment_orders SET "nextCheckAt"=now() WHERE "bookingId"=$1', [expiring.id]); });
  await jobs(page);
  const resumed = await page.request.post(expiring.order, { headers: buyerHeaders });
  expect(resumed.status()).toBe(200);
  const oldOrder = (await resumed.json()).orderId;
  expect(state().orderPosts).toBe(posts);
  await sql(async (db) => { await db.query('UPDATE eventora.bookings SET "expiresAt"=now()-interval \'1 second\' WHERE id=$1', [expiring.id]); });
  const replacement = await reserve(other, expiryEvent);
  await jobs(page);
  await page.goto(expiring.path);
  await expect(page.getByText("Reservation expired", { exact: true })).toBeVisible();
  const late = providerPayment(oldOrder);
  update((value) => value.payments.push(late));
  expect((await webhook(page, "payment.captured", oldOrder, late.id)).status()).toBe(204);
  await jobs(page);
  await page.reload();
  await expect(page.getByRole("link", { name: "View ticket" })).toHaveCount(0);
  await other.goto(replacement.path);
  await expect(other.getByText(/Reservation held/)).toBeVisible();
  expect(state().refunds.filter((refund) => refund.payment_id === late.id)).toHaveLength(1);

  // Provider refund status drives the final ledger state; repeated jobs cannot issue another refund.
  update((value) => { for (const refund of value.refunds) refund.status = "processed"; });
  const refundPosts = state().refundPosts;
  await sql(async (db) => { await db.query('UPDATE eventora.refunds SET "nextCheckAt"=now() WHERE status=\'PENDING\''); });
  await jobs(page);
  await page.goto(held.path);
  await expect(page.getByText(/Refund succeeded/)).toHaveCount(2);
  expect(state().refundPosts).toBe(refundPosts);
  await sql(async (db) => {
    const result = await db.query('SELECT count(*)::int AS count FROM eventora.refunds WHERE status=\'SUCCEEDED\'');
    expect(result.rows[0].count).toBe(3);
  });

  // Two independent authenticated users submit for the same last paid place.
  for (const candidate of [page, other]) {
    await candidate.goto("/checkout/" + raceEvent);
    await candidate.getByLabel("Attendee name").fill("Concurrent guest");
    await candidate.getByRole("checkbox").check();
  }
  await Promise.all([page, other].map((candidate) => candidate.getByRole("button", { name: "Reserve and pay in TEST mode" }).click()));
  await expect.poll(async () => {
    let count = 0;
    await sql(async (db) => {
      const result = await db.query('SELECT count(*)::int AS count FROM eventora.bookings WHERE "eventId"=$1 AND status=\'HELD\'', [raceEvent]);
      count = result.rows[0].count;
    });
    return count;
  }).toBe(1);
  await expect.poll(() => [page.url(), other.url()].filter((url) => url.includes("/account/bookings/")).length).toBe(1);
  const raceWinner = [page, other].find((candidate) => candidate.url().includes("/account/bookings/"))!;
  const loser = raceWinner === page ? other : page;
  await expect(loser.getByText(/no longer enough places/)).toBeVisible();
  const raceBooking = new URL(raceWinner.url()).pathname.split("/").at(-1)!;
  const orderResponse = await raceWinner.request.post("/api/v1/bookings/" + raceBooking + "/order", { headers: await paymentHeaders(raceWinner, baseURL!) });
  const raceOrder = (await orderResponse.json()).orderId;
  const wrongAmount = providerPayment(raceOrder, "captured", 100);
  update((value) => value.payments.push(wrongAmount));
  expect((await webhook(raceWinner, "payment.captured", raceOrder, wrongAmount.id)).status()).toBe(204);
  await jobs(page);
  await raceWinner.reload();
  await expect(raceWinner.getByRole("link", { name: "View ticket" })).toHaveCount(0);
  expect(state().refunds.find((refund) => refund.payment_id === wrongAmount.id)?.amount).toBe(100);
});
