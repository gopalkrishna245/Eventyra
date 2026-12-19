import type { Event, TicketType } from "@/generated/prisma/client";
import { eventTime } from "@/lib/catalog";
import { formatINR } from "@/lib/payment";

export function EventSummary({ event }: { event: Event & { category: { name: string }; tiers: TicketType[] } }) {
  return <dl className="grid gap-4 rounded-xl border border-border p-5">
    <div><dt className="font-semibold">Category and location</dt>
      <dd>{event.category.name} · {event.venue}, {event.address}, {event.city}</dd></div>
    <div><dt className="font-semibold">Event time</dt>
      <dd>{eventTime(event.startsAt)} to {eventTime(event.endsAt)}</dd></div>
    <div><dt className="font-semibold">Description</dt><dd className="whitespace-pre-wrap break-words">{event.description}</dd></div>
    <div><dt className="font-semibold">Schedule</dt><dd className="whitespace-pre-wrap break-words">{event.schedule}</dd></div>
    <div><dt className="font-semibold">Ticket tiers · Venue capacity {event.capacity}</dt>
      {event.tiers.map((tier) => <dd key={tier.id}>
        {tier.name} · {tier.pricePaise ? formatINR(tier.pricePaise) : "Free"} · {tier.capacity} places · {eventTime(tier.saleStart)} to {eventTime(tier.saleEnd)}
      </dd>)}</div>
  </dl>;
}
