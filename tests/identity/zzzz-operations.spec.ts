import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { Client } from "pg";
import { hash } from "@node-rs/argon2";
import { Secret, TOTP } from "otpauth";

const password = "disposable operations test credential";
async function sql(work: (db: Client) => Promise<void>) {
  const db = new Client({ connectionString: process.env.TEST_DATABASE_URL });
  await db.connect();
  try { await work(db); } finally { await db.end(); }
}
async function login(page: Page, email: string, code?: string) {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  if (code) await page.getByLabel(/Authenticator code/).fill(code);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/account$/);
}
async function fixture() {
  const ids = Object.fromEntries(["host","otherHost","buyer","stranger","admin","organizer","otherOrganizer","event","otherEvent","future","booking","otherBooking"]
    .map((key) => [key, randomUUID()])) as Record<string, string>;
  const encoded = await hash(password);
  await sql(async (db) => {
    for (const [key, role] of [["host","ORGANIZER"],["otherHost","ORGANIZER"],["buyer","CUSTOMER"],["stranger","CUSTOMER"],["admin","CUSTOMER"]]) {
      await db.query('INSERT INTO eventora.users (id,email,name,"passwordHash",role,"verifiedAt","updatedAt") VALUES ($1,$2,$3,$4,$5,now(),now())',
        [ids[key], "ops-" + key.toLowerCase() + "@test.example", key, encoded, role]);
    }
    for (const [organizer, host] of [["organizer","host"],["otherOrganizer","otherHost"]]) {
      await db.query(`INSERT INTO eventora.organizer_profiles(id,"userId","businessName",contact,status,"updatedAt")
        VALUES($1,$2,$3,$4,'APPROVED',now())`, [ids[organizer], ids[host], "Operations " + organizer, "ops-" + host.toLowerCase() + "@test.example"]);
    }
    for (const [key, organizer, title, ended] of [["event","organizer","Operations historic event",true],["otherEvent","otherOrganizer","Other historic event",true],["future","organizer","Operations upcoming event",false]] as const) {
      await db.query(`INSERT INTO eventora.events(id,"organizerId","categoryId",slug,title,description,schedule,venue,address,city,"startsAt","endsAt",capacity,status,"updatedAt")
        VALUES($1::uuid,$2,'ad880022-bd4e-4e8b-b68d-c2565b8d3004',$1::uuid::text,$3,'Event fixture for operations','Doors open','Hall','Venue address','Pune',
          CASE WHEN $4 THEN '2024-01-10T05:00:00Z'::timestamptz ELSE now()+interval '2 days' END,
          CASE WHEN $4 THEN '2024-01-10T08:00:00Z'::timestamptz ELSE now()+interval '3 days' END,20,'PUBLISHED',now())`,
        [ids[key], ids[organizer], title, ended]);
    }
    await db.query(`INSERT INTO eventora.ticket_types(id,"eventId",name,capacity,"pricePaise","saleStart","saleEnd")
      VALUES($1,$2,'Free',20,0,now()-interval '1 day',now()+interval '1 day')`, [randomUUID(), ids.future]);
    for (const [eventKey, bookingKey, buyerKey, amount] of [["event","booking","buyer",50000],["otherEvent","otherBooking","stranger",40000]] as const) {
      const booking = ids[bookingKey], event = ids[eventKey];
      await db.query(`INSERT INTO eventora.bookings(id,"userId","eventId",reference,"requestKey","requestHash",status,"totalPaise","termsVersion","confirmedAt","createdAt")
        VALUES($1,$2,$3,$4,$5,'fixture','CONFIRMED',$6,'test-paid-v1','2024-01-10T04:00:00Z','2024-01-10T04:00:00Z')`,
        [booking, ids[buyerKey], event, "OPS-" + bookingKey, randomUUID(), amount]);
      const tiers = eventKey === "event" ? [{ name: "General", price: 15000, guests: ["=SUM(1,2)", "Second guest"] }, { name: "Premium", price: 20000, guests: ["Third guest"] }] :
        [{ name: "Other", price: 40000, guests: ["Foreign attendee"] }];
      for (const tier of tiers) {
        const tierId = randomUUID(), itemId = randomUUID();
        await db.query(`INSERT INTO eventora.ticket_types(id,"eventId",name,capacity,"pricePaise","saleStart","saleEnd")
          VALUES($1,$2,$3,20,$4,'2024-01-09T00:00:00Z','2024-01-10T04:59:00Z')`, [tierId,event,tier.name,tier.price]);
        await db.query(`INSERT INTO eventora.booking_items(id,"bookingId","ticketTypeId",quantity,"unitPaise","tierNameSnapshot") VALUES($1,$2,$3,$4,$5,$6)`,
          [itemId,booking,tierId,tier.guests.length,tier.price,tier.name]);
        for (let index=0; index<tier.guests.length; index++) {
          const guest = randomUUID(), ticket = randomUUID();
          await db.query('INSERT INTO eventora.booking_guests(id,"bookingItemId",ordinal,"attendeeName") VALUES($1,$2,$3,$4)', [guest,itemId,index+1,tier.guests[index]]);
          await db.query('INSERT INTO eventora.digital_tickets(id,"guestId","tokenDigest","encryptedToken") VALUES($1,$2,$3,$4)', [ticket,guest,randomUUID(),"synthetic-historic-no-credential"]);
          if (tier.guests[index] === "=SUM(1,2)") await db.query('INSERT INTO eventora.check_ins(id,"ticketId","operatorId","scannedAt") VALUES($1,$2,$3,\'2024-01-10T05:10:00Z\')', [randomUUID(),ticket,ids.host]);
        }
      }
      const order = randomUUID();
      await db.query(`INSERT INTO eventora.payment_orders(id,"bookingId","providerOrderId",receipt,"amountPaise",status) VALUES($1,$2,$3,$4,$5,'PAID')`,
        [order,booking,"order_" + randomUUID().replaceAll("-",""),"ops-" + bookingKey,amount]);
      const winner = randomUUID();
      await db.query(`INSERT INTO eventora.payments(id,"orderId","providerPaymentId",status,"amountPaise",currency,winner,"capturedAt")
        VALUES($1,$2,$3,'CAPTURED',$4,'INR',true,'2024-01-10T04:00:00Z')`, [winner,order,"pay_" + randomUUID().replaceAll("-",""),amount]);
      if (eventKey === "event") {
        const surplus = randomUUID();
        await db.query(`INSERT INTO eventora.payments(id,"orderId","providerPaymentId",status,"amountPaise",currency,winner,"capturedAt")
          VALUES($1,$2,$3,'REFUNDED',10000,'INR',false,'2024-01-10T04:15:00Z')`, [surplus,order,"pay_" + randomUUID().replaceAll("-","")]);
        await db.query(`INSERT INTO eventora.refunds(id,"paymentId","providerRefundId","amountPaise",status,reason,"completedAt")
          VALUES($1,$2,$3,10000,'SUCCEEDED','TEST_SURPLUS','2024-01-11T04:00:00Z')`, [randomUUID(),surplus,"rfnd_" + randomUUID().replaceAll("-","")]);
        await db.query(`INSERT INTO eventora.payments(id,"orderId","providerPaymentId",status,"amountPaise",currency)
          VALUES($1,$2,$3,'FAILED',50000,'INR')`, [randomUUID(),order,"pay_" + randomUUID().replaceAll("-","")]);
      }
    }
  });
  return ids;
}

async function metric(page: Page, label: string, value: string) {
  await expect(page.locator("dl > div").filter({ has: page.getByText(label, { exact: true }) }).locator("dd").first()).toHaveText(value);
}

test("account, review moderation, roster export, operations and scoped ledger dashboards", async ({ page, browser, baseURL }) => {
  test.setTimeout(180_000);
  const data = await fixture();
  const adminContext = await browser.newContext({ baseURL });
  const hostContext = await browser.newContext({ baseURL });
  const strangerContext = await browser.newContext({ baseURL });
  const admin = await adminContext.newPage();
  const host = await hostContext.newPage();
  const stranger = await strangerContext.newPage();
  const seed = new Secret({ size: 20 });
  execFileSync(process.execPath, ["--conditions=react-server", "--import", "tsx", "scripts/provision-admin.ts"], {
    env: { ...process.env, DATABASE_URL: process.env.TEST_DATABASE_URL, ADMIN_EMAIL: "ops-admin@test.example",
      ADMIN_TOTP_SECRET: seed.base32, ADMIN_CHANGE_REASON: "Operations integration" },
  });
  await login(admin, "ops-admin@test.example", new TOTP({ secret: seed }).generate());
  await login(host, "ops-host@test.example");
  await login(page, "ops-buyer@test.example");
  await login(stranger, "ops-stranger@test.example");
  const guest = await browser.newPage({ baseURL });
  await guest.goto("/checkout/" + data.future);
  await expect(guest).toHaveURL(/\/login\?returnTo=/);
  await guest.getByLabel("Email", { exact: true }).fill("ops-buyer@test.example");
  await guest.getByLabel("Password", { exact: true }).fill(password);
  await guest.getByRole("button", { name: "Sign in" }).click();
  await expect(guest).toHaveURL("/checkout/" + data.future);
  await guest.close();

  await page.goto("/events/" + data.future);
  await page.getByRole("button", { name: "Save to wishlist" }).click();
  await expect(page.getByRole("button", { name: "Remove from wishlist" })).toBeVisible();
  await page.goto("/account/wishlist");
  await expect(page.getByRole("link", { name: /Operations upcoming event/ })).toBeVisible();
  await page.getByRole("button", { name: "Remove from wishlist" }).click();
  await expect(page.getByText(/No saved events yet/)).toBeVisible();
  await page.goto("/checkout/result/" + data.booking);
  await expect(page).toHaveURL("/account/bookings/" + data.booking);

  await page.goto("/account/reviews");
  await expect(page.getByRole("heading", { name: "Operations historic event" })).toBeVisible();
  await page.getByLabel("Your review").fill("A thoughtful experience with excellent venue staff.");
  await page.getByRole("combobox", { name: "Rating" }).selectOption("4");
  const reviewForm = page.locator("form").filter({ has: page.getByRole("button", { name: "Submit review" }) });
  const fields = await reviewForm.evaluate((form) => Object.fromEntries(new FormData(form as HTMLFormElement)) as Record<string,string>);
  const forged = await stranger.request.post("/account/reviews", { headers: { origin: baseURL! }, multipart: fields, maxRedirects: 0 });
  expect(forged.status()).toBe(303);
  expect(forged.headers().location).toContain("status=forbidden");
  const strangerCsrf = (await (await stranger.request.get("/api/v1/csrf")).json()).token;
  const ineligible = await stranger.request.post("/account/reviews", {
    headers: { origin: baseURL! }, multipart: { ...fields, _csrf: strangerCsrf }, maxRedirects: 0,
  });
  expect(ineligible.status()).toBe(303);
  expect(ineligible.headers().location).toContain("status=conflict");
  await page.getByRole("button", { name: "Submit review" }).click();
  await expect(page.getByText("Review pending", { exact: true })).toBeVisible();
  await stranger.goto("/events/" + data.event);
  await expect(stranger.getByText("No published reviews yet.")).toBeVisible();
  await admin.goto("/admin/reviews");
  await admin.getByLabel("Moderation reason").fill("Verified experience");
  await admin.getByRole("button", { name: "Publish review" }).click();
  await expect(admin.getByRole("status")).toContainText("saved");
  await stranger.reload();
  await expect(stranger.getByText("A thoughtful experience with excellent venue staff.")).toBeVisible();
  await expect(stranger.getByText("4.0 of 5 · 1 review")).toBeVisible();
  await page.goto("/account/reviews");
  await page.getByLabel("Your review").fill("Updated attendee experience for moderation.");
  await page.getByRole("button", { name: "Update review" }).click();
  await expect(page.getByText("Review pending", { exact: true })).toBeVisible();
  await admin.goto("/admin/reviews");
  await admin.getByLabel("Moderation reason").fill("Requires additional review");
  await admin.getByRole("button", { name: "Hide review" }).click();
  await stranger.reload();
  await expect(stranger.getByText("No published reviews yet.")).toBeVisible();

  await page.goto("/account/profile");
  await page.getByRole("combobox", { name: "Appearance" }).selectOption("DARK");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.getByRole("combobox", { name: "Appearance" })).toHaveValue("DARK");
  await host.goto("/organizer/settings");
  await host.getByLabel("Business contact email").fill("updated-contact@test.example");
  await host.getByRole("button", { name: "Save organization settings" }).click();
  await expect(host.getByRole("status")).toContainText("saved");

  await host.goto("/organizer/bookings?q=OPS-booking");
  await host.getByRole("link", { name: "Operations historic event" }).click();
  await expect(host.getByText("General · 2 × ₹150.00")).toBeVisible();
  expect((await host.goto("/organizer/bookings/" + data.otherBooking))?.status()).toBe(404);
  expect((await host.request.get("/api/v1/organizer/events/" + data.otherEvent + "/attendees.csv")).status()).toBe(404);
  expect((await stranger.request.get("/api/v1/organizer/events/" + data.event + "/attendees.csv")).status()).toBe(403);
  const exported = await host.request.get("/api/v1/organizer/events/" + data.event + "/attendees.csv");
  expect(exported.status()).toBe(200);
  const csv = await exported.text();
  expect(csv).toContain("\"'=SUM(1,2)\"");
  expect(csv).toContain("Third guest");
  expect(csv).not.toContain("Foreign attendee");
  expect(csv).not.toContain("ops-buyer@test.example");
  expect(csv).not.toContain("synthetic-historic");
  await host.goto("/organizer/events/" + data.event + "/tickets");
  await expect(host.getByText("Capacity 20 · Confirmed 2 · Held 0 · Available 18")).toBeVisible();

  const range = "?from=2024-01-10&through=2024-01-11";
  await host.goto("/organizer/analytics" + range + "&event=" + data.event);
  await metric(host, "Confirmed bookings", "1");
  await metric(host, "Confirmed places", "3");
  await metric(host, "Admissions", "1");
  await metric(host, "Gross TEST captures", "₹600.00");
  await metric(host, "Completed TEST refunds", "₹100.00");
  await metric(host, "Net recorded TEST collections", "₹500.00");
  expect((await host.goto("/organizer/analytics" + range + "&event=" + data.otherEvent))?.status()).toBe(404);
  await admin.goto("/admin/analytics" + range);
  await metric(admin, "Confirmed bookings", "2");
  await metric(admin, "Confirmed places", "4");
  await metric(admin, "Gross TEST captures", "₹1,000.00");
  await metric(admin, "Completed TEST refunds", "₹100.00");
  await metric(admin, "Net recorded TEST collections", "₹900.00");
  await admin.screenshot({ path: test.info().outputPath("admin-analytics.png"), fullPage: true });
  await admin.getByText("Daily reporting data").click();
  await expect(admin.getByRole("row").filter({ hasText: "2024-01-11" })).toContainText("₹100.00");

  await admin.goto("/admin/categories");
  await admin.getByLabel("New category name").fill("Operations category");
  await admin.getByLabel("Creation reason").fill("Test taxonomy");
  await admin.getByRole("button", { name: "Create category" }).click();
  await expect(admin.getByRole("status")).toContainText("saved");
  const categoryCard = admin.locator("section").filter({ has: admin.getByRole("heading", { name: "Operations category", exact: true }) });
  await categoryCard.getByLabel("Category name").fill("Updated operations category");
  await categoryCard.getByLabel("Change reason").fill("Correct label");
  await categoryCard.getByRole("button", { name: "Rename" }).click();
  const updated = admin.locator("section").filter({ has: admin.getByRole("heading", { name: "Updated operations category" }) });
  await updated.getByLabel("Change reason").fill("Retire test category");
  await updated.getByRole("button", { name: "Archive" }).click();
  await expect(updated.getByRole("button", { name: "Restore" })).toBeVisible();
  await updated.getByLabel("Change reason").fill("Restore test category");
  await updated.getByRole("button", { name: "Restore" }).click();
  await expect(updated.getByRole("button", { name: "Archive" })).toBeVisible();

  await stranger.goto("/contact");
  await stranger.getByLabel("Reply email").fill("ops-stranger@test.example");
  await stranger.getByLabel("Subject").fill("Operations complaint");
  await stranger.getByLabel("Message", { exact: true }).fill("The venue accessibility information needs clarification.");
  await stranger.getByRole("button", { name: "Send message" }).click();
  await admin.goto("/admin/reports");
  await admin.getByRole("link", { name: "Operations complaint" }).click();
  await admin.getByLabel("Case note").fill("Assigned for review");
  await admin.getByRole("button", { name: "Take case" }).click();
  await expect(admin.getByText("Current case note: Assigned for review")).toBeVisible();
  await admin.getByLabel("Case note").fill("Escalate for venue review");
  await admin.getByRole("button", { name: "Escalate" }).click();
  await expect(admin.getByText("Current case note: Escalate for venue review")).toBeVisible();
  await admin.getByLabel("Case note").fill("Clarification verified by team");
  await admin.getByRole("button", { name: "Resolve" }).click();
  await expect(admin.getByText("Current case note: Clarification verified by team")).toBeVisible();
  await admin.goto("/admin/audit?q=ATTENDEES_EXPORTED");
  await expect(admin.getByText("ATTENDEES_EXPORTED", { exact: true })).toBeVisible();
  await admin.goto("/admin/bookings/" + data.booking);
  await expect(admin.getByText("General · 2 × ₹150.00")).toBeVisible();
  await admin.goto("/admin/payments?q=ops-booking");
  await expect(admin.getByRole("link", { name: /Operations historic event/ })).toBeVisible();

  // Review navigation and pages across all roles, including mobile overflow.
  const pages: [Page, string[]][] = [
    [page, ["/account", "/account/bookings", "/account/tickets", "/account/wishlist", "/account/reviews", "/account/notifications", "/account/profile"]],
    [host, ["/organizer", "/organizer/events", "/organizer/events/new", "/organizer/bookings", "/organizer/analytics", "/organizer/settings"]],
    [admin, ["/admin", "/admin/users/" + data.buyer, "/admin/organizers/" + data.organizer, "/admin/events", "/admin/event-approvals",
      "/admin/categories", "/admin/bookings", "/admin/payments", "/admin/reports", "/admin/reviews", "/admin/analytics", "/admin/settings", "/admin/audit"]],
    [stranger, ["/about", "/terms", "/privacy"]],
  ];
  for (const [actor, paths] of pages) {
    for (const path of paths) expect((await actor.goto(path))?.status()).toBe(200);
    await actor.setViewportSize({ width: 390, height: 844 });
    await actor.goto(paths[0]);
    expect(await actor.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    const audit = await new AxeBuilder({ page: actor }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(audit.violations.map((item) => ({ id: item.id, nodes: item.nodes.map((node) => node.target) })), paths[0]).toEqual([]);
  }
});
