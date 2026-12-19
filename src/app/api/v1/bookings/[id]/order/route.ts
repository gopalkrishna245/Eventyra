import { z } from "zod";
import { paymentBuyer } from "@/server/payment-http";
import { prepareOrder } from "@/server/payments";
import { paidEnabled, razorpayConfig } from "@/server/razorpay";
import { database } from "@/server/db";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await paymentBuyer(request);
  if (!user) return new Response(null, { status: 403 });
  const id = z.uuid().safeParse((await params).id).data;
  if (!id || !await database().booking.findFirst({ where: { id, userId: user.id }, select: { id: true } })) return new Response(null, { status: 404 });
  if (!paidEnabled()) return new Response(null, { status: 503 });
  const order = await prepareOrder(id, user.id);
  if (!order) return Response.json({ status: "pending" }, { status: 202, headers: { "Cache-Control": "no-store" } });
  return Response.json({ key: razorpayConfig().key, orderId: order.providerOrderId, amount: order.amountPaise, currency: order.currency },
    { headers: { "Cache-Control": "no-store" } });
}
