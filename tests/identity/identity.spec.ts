import { expect, test, type Page } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { Secret, TOTP } from "otpauth";

async function link(email: string, subject: string) {
  let url: string | undefined;
  await expect.poll(() => {
    const inbox = process.env.IDENTITY_TEST_INBOX!;
    if (!existsSync(inbox)) return undefined;
    const lines = readFileSync(inbox, "utf8").split("\n").slice(0, -1);
    const delivery = lines.map((line) => JSON.parse(line))
      .findLast((item) => item.to[0] === email && item.subject === subject);
    url = delivery?.text.match(/http:\/\/[^\s]+/)?.[0];
    return url;
  }).toBeTruthy();
  return url!;
}

const password = "a test password with spaces";

async function register(page: Page, name: string, email: string) {
  await page.goto("/register");
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel(/Password/).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("status")).toContainText("eligible");
  const url = await link(email, "Verify your Eventyra email");
  await page.goto(url);
  await page.getByLabel("Password used to register").fill(password);
  await page.getByRole("button", { name: "Verify email", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Email verified. You can now sign in.");
  return url;
}

async function login(page: Page, email: string, credential = password, otp?: string) {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(credential);
  if (otp) await page.getByLabel(/Authenticator/).fill(otp);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("verifies, recovers, reviews organizer access and revokes active sessions", async ({ browser, page, baseURL }) => {
  const applicant = "candidate@example.test";
  const adminEmail = "admin@example.test";
  const verification = await register(page, "Candidate", applicant);
  await page.goto(verification);
  await page.getByLabel("Password used to register").fill(password);
  await page.getByRole("button", { name: "Verify email", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("could not be completed");

  await login(page, applicant);
  await expect(page).toHaveURL(/\/account$/);
  await page.goto("/admin/users");
  await expect(page.getByRole("status")).toContainText("do not have access");
  await page.goto("/organizer");
  await expect(page.getByRole("status")).toContainText("do not have access");
  await page.goto("/account/organizer-application");
  await page.getByLabel("Organization name").fill("Candidate Events");
  await page.getByRole("button", { name: "Submit application" }).click();
  await expect(page.getByText("Status: pending")).toBeVisible();

  const admin = await browser.newPage({ baseURL });
  await register(admin, "Operator", adminEmail);
  const secret = new Secret({ size: 20 });
  execFileSync(process.execPath, ["--conditions=react-server", "--import", "tsx", "scripts/provision-admin.ts"], {
    env: { ...process.env, DATABASE_URL: process.env.TEST_DATABASE_URL, ADMIN_EMAIL: adminEmail, ADMIN_TOTP_SECRET: secret.base32,
      ADMIN_CHANGE_REASON: "Disposable test enrollment" },
  });
  await login(admin, adminEmail);
  await expect(admin.getByRole("alert").filter({ hasText: "Sign-in failed" })).toBeVisible();
  const otp = new TOTP({ secret }).generate();
  await login(admin, adminEmail, password, otp);
  await expect(admin).toHaveURL(/\/account$/);
  const replay = await browser.newPage({ baseURL });
  await login(replay, adminEmail, password, otp);
  await expect(replay.getByRole("alert").filter({ hasText: "Sign-in failed" })).toBeVisible();
  await replay.close();

  await admin.goto("/admin/organizers");
  const applicationCard = admin.locator("section").filter({ hasText: applicant });
  const approvalForm = applicationCard.locator("form");
  const fields = await approvalForm.evaluate((form) => Object.fromEntries(
    new FormData(form as HTMLFormElement).entries(),
  ) as Record<string, string>);
  const unauthorized = await page.request.post("/admin/organizers", {
    headers: { origin: baseURL! }, multipart: { ...fields, reason: "Unauthorized decision", decision: "APPROVED" },
    maxRedirects: 0,
  });
  expect(unauthorized.status()).toBe(303);
  expect(unauthorized.headers().location).toContain("/account?status=forbidden");
  await applicationCard.getByLabel("Decision reason").fill("Please clarify your organization");
  await applicationCard.getByRole("button", { name: "Reject", exact: true }).click();
  await expect(admin.getByRole("status")).toContainText("saved");
  await login(page, applicant);
  await expect(page).toHaveURL(/\/account$/);
  await page.goto("/account/organizer-application");
  await expect(page.getByText("Please clarify your organization")).toBeVisible();
  await page.getByRole("button", { name: "Submit application" }).click();
  await expect(page.getByText("Status: pending")).toBeVisible();
  await admin.goto("/admin/organizers");
  await applicationCard.getByLabel("Decision reason").fill("Application checked");
  await applicationCard.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(admin.getByRole("status")).toContainText("saved");

  await login(page, applicant);
  await expect(page).toHaveURL(/\/account$/);
  await page.goto("/organizer");
  await expect(page.getByRole("heading", { name: "Organizer workspace" })).toBeVisible();

  const userCard = admin.locator("section").filter({ hasText: applicant });
  await admin.goto("/admin/users");
  const forged = await admin.request.post("/api/auth/signout", { headers: { origin: "https://foreign.example" } });
  expect(forged.status()).toBe(403);
  await userCard.getByLabel("Status change reason").fill("Suspend during review");
  await userCard.getByRole("button", { name: "Suspend" }).click();
  await expect(admin.getByRole("status")).toContainText("saved");
  await page.goto("/organizer");
  await expect(page).toHaveURL(/\/login$/);
  await userCard.getByLabel("Status change reason").fill("Review complete");
  await userCard.getByRole("button", { name: "Restore" }).click();
  await expect(admin.getByRole("status")).toContainText("saved");
  await page.goto("/account");
  await expect(page).toHaveURL(/\/login$/);
  await login(page, applicant);
  await expect(page).toHaveURL(/\/account$/);

  const recovery = await browser.newPage({ baseURL });
  await recovery.goto("/forgot-password");
  await recovery.getByLabel("Email", { exact: true }).fill(applicant);
  await recovery.getByRole("button", { name: "Send reset link" }).click();
  await expect(recovery.getByRole("status")).toContainText("eligible");
  const resetUrl = await link(applicant, "Reset your Eventyra password");
  await recovery.goto(resetUrl);
  await recovery.getByLabel(/New password/).fill("a completely different test password");
  await recovery.getByRole("button", { name: "Update password" }).click();
  await expect(recovery.getByRole("status")).toContainText("Password updated");
  await recovery.goto(resetUrl);
  await recovery.getByLabel(/New password/).fill(password);
  await recovery.getByRole("button", { name: "Update password" }).click();
  await expect(recovery.getByRole("status")).toContainText("could not be completed");
  await page.goto("/account");
  await expect(page).toHaveURL(/\/login$/);
  await login(page, applicant, "a completely different test password");
  await expect(page).toHaveURL(/\/account$/);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test("an email owner can recover an unverified registration", async ({ page }) => {
  const email = "unverified@example.test";
  await page.goto("/register");
  await page.getByLabel("Name", { exact: true }).fill("Unverified customer");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel(/Password/).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("status")).toContainText("eligible");
  await login(page, email);
  await expect(page).toHaveURL(/\/account$/);
  await page.goto("/account/organizer-application");
  await expect(page.getByRole("status")).toContainText("do not have access");
  await page.goto("/forgot-password");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("status")).toContainText("eligible");
  await page.goto(await link(email, "Reset your Eventyra password"));
  const replacement = "new password chosen by the mailbox owner";
  await page.getByLabel(/New password/).fill(replacement);
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(page.getByRole("status")).toContainText("Password updated");
  await login(page, email, replacement);
  await expect(page.getByRole("link", { name: "Organizer application" })).toBeVisible();
});
