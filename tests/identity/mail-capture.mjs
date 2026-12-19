import { appendFileSync, existsSync } from "node:fs";
import { razorpayDouble } from "./razorpay-double.mjs";
const original = globalThis.fetch;
if (!process.env.IDENTITY_TEST_INBOX || process.env.RESEND_API_KEY !== "identity-test-only") {
  throw new Error("Mail capture is for isolated identity tests.");
}
const images = new Map();
globalThis.fetch = async (input, init) => {
  const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url, "http://localhost");
  if (url.origin === "https://api.razorpay.com") return razorpayDouble(url, init);
  if (url.origin === "https://api.cloudinary.com" && url.pathname.startsWith("/v1_1/eventora-test/image/")) {
    const fields = init.body;
    const id = fields.get("public_id");
    if (fields.get("type") !== "authenticated" || !fields.get("signature")) return new Response(null, { status: 400 });
    if (url.pathname.endsWith("/upload")) {
      images.set(id, await fields.get("file").arrayBuffer());
      return Response.json({ public_id: id });
    }
    return Response.json({ result: images.delete(id) ? "ok" : "not found" });
  }
  if (url.origin === "https://res.cloudinary.com" && url.pathname.startsWith("/eventora-test/image/authenticated/s--")) {
    const id = url.pathname.match(/eventora\/[a-f0-9-]+(?=\.webp$)/)?.[0];
    const bytes = images.get(id);
    return bytes ? new Response(bytes, { headers: { "content-type": "image/webp" } }) : new Response(null, { status: 404 });
  }
  if (String(input) !== "https://api.resend.com/emails") return original(input, init);
  if (existsSync(process.env.IDENTITY_TEST_INBOX + ".fail-mail")) return new Response(null, { status: 503 });
  appendFileSync(process.env.IDENTITY_TEST_INBOX, init.body + "\n");
  return Promise.resolve(new Response(JSON.stringify({ id: "test" }), { status: 200 }));
};
