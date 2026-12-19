import { z } from "zod";
import { database } from "@/server/db";
import { boundedBody, paymentBuyer } from "@/server/payment-http";
import { verifyCallback } from "@/server/razorpay";
import { reconcilePayment } from "@/server/payments";

const payload = z.object({
  razorpay_order_id: z.string().max(100), razorpay_payment_id: z.string().max(100), razorpay_signature: z.string().max(128),
});
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return new Response(null, { status: 415 });
  const user = await paymentBuyer(request);
  if (!user) return new Response(null, { status: 403 });
  const id = z.uuid().safeParse((await params).id).data;
  if (!id) return new Response(null, { status: 404 });
  const order = await database().paymentOrder.findFirst({ where: { bookingId: id, booking: { userId: user.id } } });
  if (!order?.providerOrderId) return new Response(null, { status: 404 });
  let input;
  try { input = payload.parse(JSON.parse(new TextDecoder().decode(await boundedBody(request, 4096)))); }
  catch { return new Response(null, { status: 400 }); }
  try {
    if (input.razorpay_order_id !== order.providerOrderId ||
        !verifyCallback(order.providerOrderId, input.razorpay_payment_id, input.razorpay_signature)) return new Response(null, { status: 400 });
    const status = await reconcilePayment(input.razorpay_payment_id, order.providerOrderId);
    return Response.json({ status }, { status: status === "confirmed" ? 200 : 202, headers: { "Cache-Control": "no-store" } });
  } catch { return Response.json({ status: "pending" }, { status: 202, headers: { "Cache-Control": "no-store" } }); }
}
