import { defineConfig } from "@playwright/test";

const port = Number(process.env.IDENTITY_TEST_PORT ?? "3199");
const origin = `http://127.0.0.1:${port}`;
export default defineConfig({
  testDir: "./tests/identity",
  timeout: 90_000,
  workers: 1,
  use: { baseURL: origin, actionTimeout: 10_000, channel: process.env.BROWSER_CHANNEL,
    browserName: process.env.BROWSER_ENGINE === "firefox" ? "firefox" : process.env.BROWSER_ENGINE === "webkit" ? "webkit" : "chromium" },
  webServer: {
    command: `node --import ./tests/identity/mail-capture.mjs ./node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port ${port}`,
    url: origin,
    env: {
      NEXTAUTH_URL: origin, RESEND_API_KEY: "identity-test-only", EMAIL_FROM: "Eventyra <test@example.test>",
      CLOUDINARY_CLOUD_NAME: "eventora-test", CLOUDINARY_API_KEY: "test", CLOUDINARY_API_SECRET: "test",
      PAYMENTS_ENABLED: "true", RAZORPAY_KEY_ID: "rzp_test_eventora", RAZORPAY_KEY_SECRET: "test-secret",
      RAZORPAY_WEBHOOK_SECRET: "test-webhook-secret",
    },
  },
});
