import { expect, test } from "@playwright/test";

test("renders the foundation without horizontal overflow", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("Eventyra | Discover events");
  await expect(page.getByRole("link", { name: "Eventyra", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Find your next event" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Search" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Host an event", exact: true })).toBeVisible();
  expect((await page.request.get("/images/eventora-courtyard.webp")).status()).toBe(200);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(await page.content()).not.toContain("DATABASE_URL");
  await page.getByRole("link", { name: "Host an event", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Host an event", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Sign in to host" }).click();
  await expect(page).toHaveURL(/\/login\?returnTo=(?:\/|%2F)host$/i);
});
