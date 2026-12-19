import { databaseUrl } from "./config";

export function releaseConfigErrors(env: Record<string, string | undefined>) {
  const issues: string[] = [];
  try {
    const db = new URL(databaseUrl(env.DATABASE_URL));
    if (env.VERCEL === "1" && ["localhost", "127.0.0.1", "[::1]"].includes(db.hostname)) issues.push("DATABASE_URL must point to hosted PostgreSQL.");
  } catch { issues.push("DATABASE_URL must use a valid PostgreSQL URL and verified remote TLS."); }
  try {
    const origin = new URL(env.NEXTAUTH_URL ?? "");
    if (origin.protocol !== "https:" || origin.username || origin.password || origin.search || origin.hash || origin.pathname !== "/") {
      issues.push("NEXTAUTH_URL must be a canonical HTTPS origin.");
    }
  } catch { issues.push("NEXTAUTH_URL must be a canonical HTTPS origin."); }
  const secrets = ["NEXTAUTH_SECRET", "RATE_LIMIT_SECRET", "CRON_SECRET"] as const;
  for (const name of secrets) if (!env[name] || env[name].length < 32) issues.push(name + " must contain at least 32 characters.");
  const ticketVersion = Number(env.TICKET_KEY_VERSION ?? "1");
  if (!Number.isSafeInteger(ticketVersion) || ticketVersion < 1) issues.push("TICKET_KEY_VERSION must be a positive integer.");
  const ticketKeyName = ticketVersion === 1 ? "TICKET_KEY" : "TICKET_KEY_" + ticketVersion;
  for (const name of ["ADMIN_MFA_KEY", ticketKeyName]) {
    const encoded = env[name] ?? "";
    if (!/^[a-zA-Z0-9+/]{43}=$/.test(encoded) || Buffer.from(encoded, "base64").length !== 32) issues.push(name + " must encode 32 random bytes.");
  }
  const independent = [...secrets, "ADMIN_MFA_KEY", ticketKeyName].map((name) => env[name]).filter(Boolean);
  if (new Set(independent).size !== independent.length) issues.push("Session, rate, cron and encryption secrets must be independent.");
  for (const name of ["RESEND_API_KEY", "EMAIL_FROM", "CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"]) {
    if (!env[name]?.trim()) issues.push(name + " is required.");
  }
  if (env.VERCEL_ENV === "production" && (env.PAYMENTS_ENABLED === "true" || env.RAZORPAY_KEY_ID ||
    env.RAZORPAY_KEY_SECRET || env.RAZORPAY_WEBHOOK_SECRET || env.RAZORPAY_WEBHOOK_PREVIOUS_SECRET || env.CSP_REPORT_ONLY === "true")) {
    issues.push("Production requires enforced CSP and payment credentials disabled.");
  }
  if (env.PAYMENTS_ENABLED === "true" &&
      (!/^rzp_test_[A-Z0-9a-z]+$/.test(env.RAZORPAY_KEY_ID ?? "") || !env.RAZORPAY_KEY_SECRET ||
      !env.RAZORPAY_WEBHOOK_SECRET || env.RAZORPAY_WEBHOOK_SECRET === env.RAZORPAY_KEY_SECRET)) {
    issues.push("Test checkout requires test credentials and a separate webhook secret.");
  }
  return issues;
}
