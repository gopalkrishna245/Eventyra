import Link from "next/link";
import { z } from "zod";
import { requireOrganizer } from "@/server/access";
import { database } from "@/server/db";
import { eventTime } from "@/lib/catalog";
import { Heading } from "../../fields";

export default async function MyEvents({ searchParams }: { searchParams: Promise<{ after?: string }> }) {
  const { organizerId } = await requireOrganizer();
  const cursor = z.uuid().safeParse((await searchParams).after).data;
  const events = await database().event.findMany({
    where: { organizerId, ...(cursor && { id: { lt: cursor } }) }, orderBy: { id: "desc" }, take: 26,
  });
  return <><Heading>My events</Heading><Link href="/organizer/events/new" className="font-semibold text-primary">Create event</Link>
    {!events.length && <p>No events on this page.</p>}
    <ul className="divide-y divide-border">{events.slice(0, 25).map((event) => <li key={event.id} className="space-y-1 py-4">
      <Link className="font-semibold" href={`/organizer/events/${event.id}/edit`}>{event.title}</Link>
      <p className="text-sm text-muted-foreground">{event.status.toLowerCase()} · {eventTime(event.startsAt)}</p>
    </li>)}</ul>
    {events.length > 25 && <Link href={`?after=${events[24].id}`}>Next page</Link>}
  </>;
}
