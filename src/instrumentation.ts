export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.VERCEL === "1" || process.env.EVENTORA_REQUIRE_CONFIG === "true") {
    const { releaseConfigErrors } = await import("./server/release-env");
    const issues = releaseConfigErrors(process.env);
    if (issues.length) throw new Error("Release configuration invalid. " + issues.join(" "));
  }
  if (process.env.PAYMENTS_ENABLED === "true" || process.env.RAZORPAY_KEY_ID) {
    const { razorpayConfig } = await import("./server/razorpay");
    razorpayConfig();
  }
}
