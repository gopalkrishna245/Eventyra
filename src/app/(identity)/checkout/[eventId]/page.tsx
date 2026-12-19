import { randomUUID } from "node:crypto";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { requireAccount } from "@/server/access";
import { database } from "@/server/db";
import { visibleEvent } from "@/server/catalog";
import { eventTime } from "@/lib/catalog";
import { GuestForm } from "./guest-form";
import { Heading } from "../../fields";
import { inventoryFilter } from "@/lib/payment";
import { paidEnabled } from "@/server/razorpay";
import { csrfForForm } from "@/components/csrf-field";

const messages: Record<string, string> = {
  invalid: "Enter each guest name and accept the booking terms.",
  conflict: "This booking request changed. Review the selection and try again.",
  closed: "The event or sale window has changed. Check availability.",
  limit: "You may book at most six places for this event.",
  soldout: "There are no longer enough places for your selection.",
  quote: "The price or checkout mode changed. Review the current total and try again.",
};

export default async function Checkout({ params, searchParams }: {
  params: Promise<{ eventId: string }>; searchParams: Promise<{ status?: string }>;
}) {
  const id = z.uuid().safeParse((await params).eventId).data;
  if (!id) notFound();
  const user = await requireAccount("/checkout/" + id);
  if (!user.verifiedAt) redirect("/verify-email");
  const db = database();
  const event = await db.event.findFirst({ where: { id, ...visibleEvent }, include: { tiers: true } });
  if (!event) notFound();
  const now = new Date();
  const used = await db.bookingItem.groupBy({ by: ["ticketTypeId"], where: { booking: { eventId: id, ...inventoryFilter(now) } }, _sum: { quantity: true } });
  const paid = paidEnabled();
  const tiers = event.tiers.filter((tier) => (tier.pricePaise === 0 || paid) && tier.saleStart <= now && tier.saleEnd > now)
    .map((tier) => ({ id: tier.id, name: tier.name, pricePaise: tier.pricePaise, remaining: tier.capacity - (used.find((item) => item.ticketTypeId === tier.id)?._sum.quantity ?? 0) }))
    .filter((tier) => tier.remaining > 0);
  const { status } = await searchParams;
  return <><Heading>Book {event.title}</Heading><p>{eventTime(event.startsAt)} · {event.venue}</p>
    {status && Object.hasOwn(messages, status) && <p role="status" className="rounded-lg border border-border p-3">{messages[status]}</p>}
    {event.startsAt > now && tiers.length ? <GuestForm eventId={id} version={event.version} requestKey={randomUUID()} tiers={tiers} csrf={await csrfForForm()} /> :
      <p role="status">No places are available right now.</p>}
  </>;
}
