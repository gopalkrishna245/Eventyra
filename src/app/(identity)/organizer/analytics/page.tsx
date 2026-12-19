import { notFound } from "next/navigation";
import { z } from "zod";
import { requireOrganizer } from "@/server/access";
import { database } from "@/server/db";
import { reportRange } from "@/lib/reporting";
import { ledger } from "@/server/analytics";
import { AnalyticsView } from "@/components/operations/analytics-view";

export default async function Analytics({ searchParams }: { searchParams: Promise<{ from?: string; through?: string; event?: string }> }) {
  const { organizerId } = await requireOrganizer();
  const query = await searchParams;
  const selected = z.uuid().safeParse(query.event).data;
  const db = database();
  if (query.event && (!selected || !await db.event.findFirst({ where: { id: selected, organizerId }, select: { id: true } }))) notFound();
  const events = await db.event.findMany({ where: { organizerId }, orderBy: { startsAt: "desc" }, select: { id: true, title: true }, take: 200 });
  if (selected && !events.some((event) => event.id === selected)) events.push(await db.event.findUniqueOrThrow({ where: { id: selected }, select: { id: true, title: true } }));
  const range = reportRange(query.from, query.through);
  return <AnalyticsView days={await ledger(range, organizerId, selected)} range={range} events={events} selected={selected} />;
}
