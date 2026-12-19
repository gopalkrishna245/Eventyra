import "server-only";
import type { Prisma } from "@/generated/prisma/client";

export async function queueFullRefund(tx: Prisma.TransactionClient, payment: { id: string; amountPaise: number; currency: string }, reason: string) {
  if (payment.currency !== "INR") return;
  await tx.refund.upsert({ where: { paymentId: payment.id },
    create: { paymentId: payment.id, amountPaise: payment.amountPaise, reason }, update: {},
  });
}
