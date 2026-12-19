import Link from "next/link";
import { z } from "zod";
import { requireAccount } from "@/server/access";
import { database } from "@/server/db";
import { Heading, Notice } from "../../fields";
import { ReviewForm } from "@/components/operations/review-form";

export default async function Reviews({ searchParams }: { searchParams: Promise<{ after?: string; status?: string }> }) {
  const user = await requireAccount();
  const { after, status } = await searchParams;
  const cursor = z.uuid().safeParse(after).data;
  const events = await database().event.findMany({ where: {
    endsAt: { lte: new Date() }, bookings: { some: { userId: user.id, items: { some: { guests: { some: { ticket: { checkIn: { isNot: null } } } } } } } },
    ...(cursor && { id: { gt: cursor } }),
  }, orderBy: { id: "asc" }, take: 26, select: { id: true, title: true, reviews: { where: { userId: user.id }, select: {
    rating: true, body: true, status: true, version: true, reason: true,
  } } } });
  return <><Heading>My reviews</Heading><Notice status={status} />
    <p className="text-sm text-muted-foreground">Write a review after an event you booked has ended and a guest on your booking was checked in.</p>
    {!events.length && <p>No attended events available to review yet.</p>}
    {events.slice(0, 25).map((event) => <section key={event.id} className="space-y-3 border-t border-border pt-4">
      <h2 className="text-xl font-semibold">{event.title}</h2>
      <ReviewForm eventId={event.id} review={event.reviews[0]} />
    </section>)}
    {events.length > 25 && <Link href={"?after=" + events[24].id}>Next page</Link>}
  </>;
}
