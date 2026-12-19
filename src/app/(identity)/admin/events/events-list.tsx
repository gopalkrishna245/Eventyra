import Link from "next/link";
import { z } from "zod";
import { requireAdmin } from "@/server/access";
import { database } from "@/server/db";
import { Heading } from "../../fields";

export async function EventsList({ queue, after }: { queue: boolean; after?: string }) {
  await requireAdmin();
  const cursor = z.uuid().safeParse(after).data;
  const events = await database().event.findMany({
    where: { ...(queue && { status: "SUBMITTED" }), ...(cursor && { id: { gt: cursor } }) },
    orderBy: { id: "asc" }, take: 26,
    include: { organizer: { select: { businessName: true } }, _count: { select: { reports: { where: { status: { not: "RESOLVED" } } } } } },
  });
  return <><Heading>{queue ? "Event approvals" : "Event management"}</Heading>
    <div className="flex flex-wrap gap-4"><Link href="/admin">Administration</Link>
      <Link href={queue ? "/admin/events" : "/admin/event-approvals"}>{queue ? "All events" : "Approval queue"}</Link></div>
    {!events.length && <p>No events on this page.</p>}
    <ul className="divide-y divide-border">{events.slice(0, 25).map((event) => <li key={event.id} className="py-4">
      <Link className="font-semibold" href={`/admin/events/${event.id}`}>{event.title}</Link>
      <p className="text-sm text-muted-foreground">{event.organizer.businessName} · {event.status.toLowerCase()} · {event._count.reports} open reports</p>
    </li>)}</ul>
    {events.length > 25 && <Link href={`?after=${events[24].id}`}>Next page</Link>}
  </>;
}
