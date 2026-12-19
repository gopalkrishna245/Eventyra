import { expect, it } from "vitest";
import { contentSecurityPolicy } from "../../src/lib/security-headers";
import { releaseConfigErrors } from "../../src/server/release-env";

const env = {
  DATABASE_URL: "postgres://runtime@db.example.test/app?sslmode=verify-full",
  NEXTAUTH_URL: "https://preview.example.test",
  NEXTAUTH_SECRET: "a".repeat(32), RATE_LIMIT_SECRET: "b".repeat(32), CRON_SECRET: "c".repeat(32),
  ADMIN_MFA_KEY: Buffer.alloc(32, 1).toString("base64"),
  TICKET_KEY: Buffer.alloc(32, 2).toString("base64"),
  RESEND_API_KEY: "fixture-mail", EMAIL_FROM: "Eventyra <test@example.test>",
  CLOUDINARY_CLOUD_NAME: "fixture", CLOUDINARY_API_KEY: "fixture", CLOUDINARY_API_SECRET: "fixture",
};
it("requires complete distinct hosted configuration without returning secret values", () => {
  expect(releaseConfigErrors(env)).toEqual([]);
  const invalid = releaseConfigErrors({ ...env, NEXTAUTH_URL: "http://preview.example.test", CRON_SECRET: env.NEXTAUTH_SECRET,
    TICKET_KEY: "invalid-key", VERCEL: "1", DATABASE_URL: "postgres://runtime@localhost/db" });
  expect(invalid.length).toBeGreaterThanOrEqual(4);
  expect(invalid.join(" ")).not.toContain(env.NEXTAUTH_SECRET);
});
it("disables live and production payment and report-only configuration", () => {
  const preview = { ...env, PAYMENTS_ENABLED: "true", RAZORPAY_KEY_ID: "rzp_test_fixture", RAZORPAY_KEY_SECRET: "test-api", RAZORPAY_WEBHOOK_SECRET: "separate-webhook" };
  expect(releaseConfigErrors(preview)).toEqual([]);
  expect(releaseConfigErrors({ ...preview, RAZORPAY_KEY_ID: "rzp_live_fixture" })).not.toEqual([]);
  expect(releaseConfigErrors({ ...preview, VERCEL_ENV: "production", CSP_REPORT_ONLY: "true" })).not.toEqual([]);
});
it("restricts scripts to request-specific nonce and test checkout to dedicated origins", () => {
  const plain = contentSecurityPolicy("fixture", { checkout: false, development: false });
  expect(plain).toContain("script-src 'self' 'nonce-fixture' 'strict-dynamic';");
  expect(plain).toContain("frame-src 'none'");
  expect(plain).not.toContain("razorpay");
  expect(plain).not.toContain("unsafe-eval");
  const staging = contentSecurityPolicy("fixture", { checkout: true, development: false });
  expect(staging).toContain("https://checkout.razorpay.com");
  expect(staging).toContain("frame-ancestors 'none'");
});
