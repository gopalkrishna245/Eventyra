import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { test, expect, type Page } from "@playwright/test";
import { Client } from "pg";
import { hash } from "@node-rs/argon2";
import { Secret, TOTP } from "otpauth";
import sharp from "sharp";

const password = "disposable catalog suite password";

async function enter(page: Page, email: string, code?: string) {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  if (code) await page.getByLabel(/Authenticator code/).fill(code);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/account$/);
}

async function fixtures() {
  const db = new Client({ connectionString: process.env.TEST_DATABASE_URL });
  await db.connect();
  const names = ["host", "reviewer", "reader", "other-host"];
  const passwordHash = await hash(password);
  try {
    for (const name of names) {
      const email = name + "@catalog.test";
      const organizer = name.endsWith("host");
      const id = randomUUID();
      await db.query('INSERT INTO eventora.users (id, email, name, "passwordHash", "verifiedAt", "updatedAt", role) VALUES ($1,$2,$3,$4,now(),now(),$5)',
        [id, email, name, passwordHash, organizer ? "ORGANIZER" : "CUSTOMER"]);
      if (organizer) await db.query(`INSERT INTO eventora.organizer_profiles
        (id, "userId", "businessName", contact, status, "updatedAt") VALUES ($1,$2,$3,$4,'APPROVED',now())`,
        [randomUUID(), id, name + " Events", email]);
    }
  } finally { await db.end(); }
}

test("creates and reviews an event, keeps its banner private, and removes a paused report from discovery", async ({ page, browser, baseURL }) => {
  await fixtures();
  const moderationContext = await browser.newContext({ baseURL });
  const moderator = await moderationContext.newPage();
  const reader = await browser.newPage({ baseURL });
  const stranger = await browser.newPage({ baseURL });
  const adminSeed = new Secret({ size: 20 });
  execFileSync(process.execPath, ["--conditions=react-server", "--import", "tsx", "scripts/provision-admin.ts"], {
    env: { ...process.env, DATABASE_URL: process.env.TEST_DATABASE_URL, ADMIN_EMAIL: "reviewer@catalog.test",
      ADMIN_TOTP_SECRET: adminSeed.base32, ADMIN_CHANGE_REASON: "Catalog integration test" },
  });
  await enter(moderator, "reviewer@catalog.test", new TOTP({ secret: adminSeed }).generate());
  await enter(page, "host@catalog.test");
  await page.goto("/host");
  await page.getByRole("link", { name: "Create event", exact: true }).click();
  await expect(page).toHaveURL(/\/organizer\/events\/new$/);
  await page.getByLabel("Event title").fill("Monsoon Music");
  await page.getByRole("combobox", { name: "Category", exact: true }).selectOption({ label: "Music" });
  await page.getByLabel("Description", { exact: true }).fill("A live evening of independent music.");
  await page.getByLabel("Schedule", { exact: true }).fill("Doors open at midnight IST.");
  await page.getByLabel("Venue", { exact: true }).fill("Riverside Hall");
  await page.getByLabel("Street address").fill("42 River Road");
  await page.getByLabel("City", { exact: true }).fill("Pune");
  await page.getByLabel("Venue capacity").fill("40");
  const year = new Date().getUTCFullYear() + 2;
  await page.getByLabel("Event starts (IST)").fill(`${year}-07-10T00:15`);
  await page.getByLabel("Event ends (IST)").fill(`${year}-07-10T02:15`);
  await page.getByLabel("Tier name").fill("General");
  await page.getByLabel("Tier capacity").fill("30");
  await page.getByLabel("Sales open (IST)").fill(`${year}-04-01T10:00`);
  await page.getByLabel("Sales close (IST)").fill(`${year}-07-10T00:00`);
  await page.getByRole("button", { name: "Add tier" }).click();
  const premium = page.getByRole("group", { name: "Tier 2", exact: true });
  await premium.getByLabel("Tier name").fill("Premium");
  await premium.getByLabel("Tier capacity").fill("10");
  await premium.getByLabel("Price (₹, 0 for free)").fill("250.50");
  await premium.getByLabel("Sales open (IST)").fill(`${year}-04-01T10:00`);
  await premium.getByLabel("Sales close (IST)").fill(`${year}-07-10T00:00`);
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByRole("status")).toHaveText("Draft updated.");
  const editPath = new URL(page.url()).pathname;

  const bad = { name: "banner.png", mimeType: "image/png", buffer: Buffer.from("not an image") };
  await page.getByLabel(/Choose image/).setInputFiles(bad);
  await page.getByLabel("Describe the image").fill("Purple event banner");
  await page.getByRole("button", { name: "Upload banner" }).click();
  await expect(page.getByRole("status")).toContainText("Banner upload failed");
  const buffer = await sharp({ create: { width: 24, height: 16, channels: 3, background: "#6021bb" } }).png().toBuffer();
  await page.getByLabel(/Choose image/).setInputFiles({ ...bad, buffer });
  await page.getByLabel("Describe the image").fill("Purple event banner");
  await page.getByRole("button", { name: "Upload banner" }).click();
  await expect(page.getByRole("status")).toContainText("Draft updated");
  const banner = (await page.getByRole("img", { name: "Purple event banner" }).getAttribute("src"))!;
  expect((await page.request.get(banner)).status()).toBe(200);
  expect((await reader.request.get(banner)).status()).toBe(404);
  await enter(stranger, "other-host@catalog.test");
  expect((await stranger.goto(editPath))?.status()).toBe(404);
  expect((await stranger.request.get(banner)).status()).toBe(404);
  await reader.goto("/explore?q=Monsoon");
  await expect(reader.getByText("No upcoming events match these filters.")).toBeVisible();

  await page.getByRole("button", { name: "Submit for review" }).click();
  await expect(page.getByRole("status")).toHaveText("Event submitted for review.");
  await expect(page.getByRole("button", { name: "Save draft" })).toHaveCount(0);
  await moderator.goto("/admin/event-approvals");
  await moderator.getByRole("link", { name: "Monsoon Music" }).click();
  await expect(moderator).toHaveURL(/\/admin\/events\/[a-f0-9-]+$/);
  const reviewPath = new URL(moderator.url()).pathname;
  const stale = await moderationContext.newPage();
  await stale.goto(reviewPath);
  await stale.getByLabel("Decision reason").fill("Stale approval");
  await moderator.getByLabel("Decision reason").fill("Clarify the event title");
  await moderator.getByRole("button", { name: "Reject" }).click();
  await expect(moderator.getByText("Clarify the event title")).toBeVisible();
  await stale.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(stale.getByRole("status")).toContainText("no longer valid");

  await page.goto(editPath);
  await expect(page.getByText("Review reason: Clarify the event title")).toBeVisible();
  await page.getByLabel("Event title").fill("Monsoon Music Live");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByRole("status")).toHaveText("Draft updated.");
  await page.getByRole("button", { name: "Submit for review" }).click();
  await expect(page.getByRole("status")).toContainText("submitted");
  await moderator.goto(reviewPath);
  await moderator.getByLabel("Decision reason").fill("Title and schedule confirmed");
  await moderator.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(moderator.getByRole("status")).toContainText("saved");
  const matched = `/explore?q=Monsoon&city=Pune&category=music&from=${year}-07-10&through=${year}-07-10&max=0`;
  await reader.goto(matched);
  await reader.getByRole("link", { name: /Monsoon Music Live/ }).click();
  await expect(reader).toHaveURL(/\/events\/monsoon-music-[a-f0-9-]+$/);
  const details = new URL(reader.url()).pathname;
  await expect(reader.getByRole("heading", { name: "Monsoon Music Live" })).toBeVisible();
  await expect(reader.getByText(/Premium · ₹250\.50 \(TEST\)/)).toBeVisible();
  expect((await reader.request.get(banner)).status()).toBe(200);
  await reader.goto(matched.replaceAll("07-10", "07-09"));
  await expect(reader.getByText("No upcoming events match these filters.")).toBeVisible();

  await enter(reader, "reader@catalog.test");
  await reader.goto(details);
  await reader.getByText("Report this event", { exact: true }).click();
  await reader.getByLabel("What should the moderation team review?").fill("Please verify the venue address.");
  await reader.getByRole("button", { name: "Submit report" }).click();
  await expect(reader.getByRole("status")).toContainText("Your report was received");
  await moderator.goto(reviewPath);
  await expect(moderator.getByText("Please verify the venue address.")).toBeVisible();
  await moderator.getByLabel("Decision reason").fill("Reviewing reported address");
  await moderator.getByRole("button", { name: "Pause listing" }).click();
  await expect(moderator.getByText("Reviewing reported address")).toBeVisible();
  expect((await reader.goto(details))?.status()).toBe(404);
  expect((await reader.request.get(banner)).status()).toBe(404);
  await reader.goto(matched);
  await expect(reader.getByText("No upcoming events match these filters.")).toBeVisible();

  for (const viewport of [{ width: 320, height: 640 }, { width: 1280, height: 900 }]) {
    await reader.setViewportSize(viewport);
    for (const path of ["/about", "/contact", "/explore"]) {
      expect((await reader.goto(path))?.status()).toBe(200);
      expect(await reader.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    }
  }
  await reader.goto("/contact");
  await reader.getByLabel("Reply email").fill("reader@catalog.test");
  await reader.getByLabel("Subject").fill("Event access question");
  await reader.getByLabel("Message", { exact: true }).fill("Is the venue accessible step-free?");
  await reader.getByRole("button", { name: "Send message" }).click();
  await expect(reader.getByRole("status")).toContainText("Your message was received");
  await moderator.goto("/admin/reports");
  await expect(moderator.getByText("Event access question")).toBeVisible();
});
