import { Secret } from "otpauth";
import { emailField, identityWrite, setting } from "../src/server/identity";
import { encryptMfa } from "../src/server/mfa";
import { database } from "../src/server/db";

async function provision() {
  const email = emailField.parse(setting("ADMIN_EMAIL"));
  const reason = setting("ADMIN_CHANGE_REASON").trim();
  const secret = setting("ADMIN_TOTP_SECRET").replace(/\s/g, "").toUpperCase();
  if (reason.length < 3 || reason.length > 500 || !/^[A-Z2-7]{32,128}$/.test(secret) ||
      Secret.fromBase32(secret).buffer.byteLength < 20) throw new Error("Invalid admin setup");
  await identityWrite(async (tx) => {
    const user = await tx.user.findUniqueOrThrow({ where: { email } });
    if (!user.verifiedAt || user.status !== "ACTIVE" || user.role === "ORGANIZER") throw new Error("Ineligible account");
    await tx.user.update({ where: { id: user.id }, data: {
      role: "ADMIN", mfaSecret: encryptMfa(secret, user.id), lastMfaStep: -1,
      sessionVersion: { increment: 1 },
    } });
    await tx.auditLog.create({ data: {
      action: user.role === "ADMIN" ? "ADMIN_MFA_ROTATED" : "ADMIN_PROVISIONED", targetId: user.id, reason,
    } });
  });
  console.log("Administrator credentials updated.");
}

provision().catch(() => {
  console.error("Admin setup failed. Check configuration and verify the active account before provisioning.");
  process.exitCode = 1;
}).finally(() => database().$disconnect());
