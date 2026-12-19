import { cronAuthorized } from "@/server/payment-http";
import { expireReservations, reconcileOrders, processRefunds } from "@/server/payments";
import { drainWebhooks } from "@/server/webhook-jobs";
import { razorpayConfig } from "@/server/razorpay";
import { purgeEphemeralRecords } from "@/server/maintenance";

export const maxDuration = 120;
export async function GET(request: Request) {
  if (!cronAuthorized(request)) return new Response(null, { status: 401 });
  try {
    const expired = await expireReservations();
    const maintenance = await purgeEphemeralRecords();
    // A free-only production environment still needs reservation expiry and maintenance.
    if (process.env.VERCEL_ENV === "production" || !process.env.RAZORPAY_KEY_ID) {
      return Response.json({ expired, maintenance, payments: "disabled" }, { headers: { "Cache-Control": "no-store" } });
    }
    razorpayConfig();
    const orders = await reconcileOrders();
    const webhooks = await drainWebhooks();
    const refunds = await processRefunds();
    return Response.json({ expired, orders, webhooks, refunds, maintenance }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Payment worker unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
