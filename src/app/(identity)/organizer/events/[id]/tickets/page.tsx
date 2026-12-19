import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireOrganizer } from "@/server/access";
import { database } from "@/server/db";
import { eventTime } from "@/lib/catalog";
import { formatINR, inventoryFilter } from "@/lib/payment";
import { Heading } from "../../../../fields";

export default async function TicketManagement({ params }: { params: Promise<{ id: string }> }) {
  const { organizerId } = await requireOrganizer();
  const id = z.uuid().safeParse((await params).id).data;
  if (!id) notFound();
  const db = database();
  const event = await db.event.findFirst({ where: { id, organizerId }, include: { tiers: true } });
  if (!event) notFound();
  const occupied = await db.bookingItem.groupBy({ by: ["ticketTypeId"], where: { booking: { eventId: id, ...inventoryFilter(new Date()) } }, _sum: { quantity: true } });
  const confirmed = await db.bookingItem.groupBy({ by: ["ticketTypeId"], where: { booking: { eventId: id, status: "CONFIRMED" } }, _sum: { quantity: true } });
  return <><Heading>Ticket management · {event.title}</Heading><Link href={`/organizer/events/${id}/edit`}>Open event editor</Link>
    {event.tiers.map((tier) => {
      const used = occupied.find((item) => item.ticketTypeId === tier.id)?._sum.quantity ?? 0;
      const booked = confirmed.find((item) => item.ticketTypeId === tier.id)?._sum.quantity ?? 0;
      return <section key={tier.id} className="grid gap-2 rounded-xl border border-border p-4">
        <h2 className="font-semibold">{tier.name} · {formatINR(tier.pricePaise)}</h2>
        <p>Capacity {tier.capacity} · Confirmed {booked} · Held {used - booked} · Available {tier.capacity - used}</p>
        <p className="text-sm text-muted-foreground">{eventTime(tier.saleStart)} to {eventTime(tier.saleEnd)}</p>
      </section>;
    })}
  </>;
}
