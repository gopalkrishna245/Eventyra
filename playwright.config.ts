import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3198";
export default defineConfig({
  testDir: "./tests/e2e",
  use: { baseURL, channel: process.env.BROWSER_CHANNEL, browserName: process.env.BROWSER_ENGINE === "firefox" ? "firefox" : process.env.BROWSER_ENGINE === "webkit" ? "webkit" : "chromium" },
  webServer: { command: "npm run start -- --hostname 127.0.0.1 --port 3198", url: baseURL },
  projects: [
    { name: "desktop", use: { colorScheme: "light" } },
    { name: "mobile", use: { colorScheme: "dark", viewport: { width: 320, height: 640 } } },
  ],
});
