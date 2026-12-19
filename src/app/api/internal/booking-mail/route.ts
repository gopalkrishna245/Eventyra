import { timingSafeEqual } from "node:crypto";
import { drainBookingMail } from "@/server/outbox";

export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const received = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from("Bearer " + (secret ?? ""));
  if (!secret || secret.length < 32 || received.length !== expected.length || !timingSafeEqual(received, expected)) {
    return new Response(null, { status: 401 });
  }
  try {
    return Response.json({ processed: await drainBookingMail() }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Mail worker unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
