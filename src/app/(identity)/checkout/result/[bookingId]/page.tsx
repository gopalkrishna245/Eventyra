import { redirect, notFound } from "next/navigation";
import { z } from "zod";
import { requireAccount } from "@/server/access";
import { database } from "@/server/db";
export default async function Result({ params }: { params: Promise<{ bookingId: string }> }) {
  const user = await requireAccount();
  const id = z.uuid().safeParse((await params).bookingId).data;
  if (!id || !await database().booking.findFirst({ where: { id, userId: user.id }, select: { id: true } })) notFound();
  redirect("/account/bookings/" + id);
}
