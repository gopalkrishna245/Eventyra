import Link from "next/link";
import { requireOrganizer } from "@/server/access";
import { Heading } from "../fields";
import { database } from "@/server/db";
import { Metrics, LedgerMetrics } from "@/components/operations/metrics";
import { ledger, totals } from "@/server/analytics";
import { reportRange } from "@/lib/reporting";
import { eventTime } from "@/lib/catalog";

export default async function Page() {
  const { organizerId } = await requireOrganizer();
  const db = database();
  const [events, open, places, recent, days] = await Promise.all([
    db.event.count({ where: { organizerId } }),
    db.event.count({ where: { organizerId, status: "PUBLISHED", startsAt: { gte: new Date() } } }),
    db.bookingItem.aggregate({ where: { booking: { event: { organizerId }, status: "CONFIRMED" } }, _sum: { quantity: true } }),
    db.event.findMany({ where: { organizerId }, orderBy: { startsAt: "desc" }, take: 5, select: { id: true, title: true, status: true, startsAt: true } }),
    ledger(reportRange(undefined, undefined), organizerId),
  ]);
  return <><div className="flex flex-wrap items-center justify-between gap-3"><Heading>Organizer workspace</Heading>
    <Link className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover" href="/organizer/events/new">Create event</Link></div>
    <Metrics items={[{ label: "My events", value: events }, { label: "Upcoming published", value: open }, { label: "Current confirmed places", value: places._sum.quantity ?? 0 }]} />
    <h2 className="text-xl font-semibold">Last 30 days</h2><LedgerMetrics values={totals(days)} /><Link href="/organizer/analytics">Open analytics</Link>
    <h2 className="text-xl font-semibold">Recent listings</h2>
    {!recent.length && <p>No events yet. Create your first listing.</p>}
    {recent.map((event) => <article key={event.id} className="rounded-xl border border-border p-4">
      <Link className="font-semibold" href={`/organizer/events/${event.id}/edit`}>{event.title}</Link>
      <p className="text-sm text-muted-foreground">{event.status.toLowerCase()} · {eventTime(event.startsAt)}</p>
    </article>)}
  </>;
}
