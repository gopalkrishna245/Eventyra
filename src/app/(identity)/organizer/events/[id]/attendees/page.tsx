import { CsrfField } from "@/components/csrf-field";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireOrganizer } from "@/server/access";
import { database } from "@/server/db";
import { eventTime } from "@/lib/catalog";
import { checkIn } from "@/app/admission-actions";
import { Field, Heading, buttonClass } from "../../../../fields";

export default async function Attendees({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ q?: string; after?: string }>;
}) {
  const { organizerId } = await requireOrganizer();
  const id = z.uuid().safeParse((await params).id).data;
  if (!id) notFound();
  const db = database();
  const event = await db.event.findFirst({ where: { id, organizerId } });
  if (!event) notFound();
  const { q, after } = await searchParams;
  const search = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const cursor = z.uuid().safeParse(after).data;
  const [rows, booked, admitted] = await Promise.all([
    db.digitalTicket.findMany({ where: { guest: { attendeeName: { contains: search, mode: "insensitive" },
      bookingItem: { booking: { eventId: id } } }, ...(cursor && { id: { gt: cursor } }) },
      orderBy: { id: "asc" }, take: 51, select: { id: true, voidedAt: true, checkIn: true,
        guest: { select: { attendeeName: true, bookingItem: { select: { tierNameSnapshot: true,
          booking: { select: { reference: true, status: true } } } } } } },
    }),
    db.bookingItem.aggregate({ where: { booking: { eventId: id, status: "CONFIRMED" } }, _sum: { quantity: true } }),
    db.checkIn.count({ where: { ticket: { guest: { bookingItem: { booking: { eventId: id } } } } } }),
  ]);
  return <><Link href={"/organizer/events/" + id + "/edit"}>Event details</Link><Heading>Attendees · {event.title}</Heading>
    <div className="grid gap-3 sm:grid-cols-2"><div className="rounded-xl border border-border p-4"><p>Confirmed places</p><p className="text-3xl font-semibold">{booked._sum.quantity ?? 0}</p></div>
      <div className="rounded-xl border border-border p-4"><p>Admitted</p><p className="text-3xl font-semibold">{admitted}</p></div></div>
    <div className="flex flex-wrap gap-4"><Link href={"/organizer/events/" + id + "/check-in"}>Open scanner</Link>
      <a href={`/api/v1/organizer/events/${id}/attendees.csv?` + new URLSearchParams({ q: search })} download>Export attendee CSV</a></div>
    <form className="flex flex-wrap items-end gap-2"><Field label="Find attendee" name="q" defaultValue={search} maxLength={100} /><button className={buttonClass}>Search</button></form>
    {!rows.length && <p>No matching attendees.</p>}
    {rows.slice(0, 50).map((ticket) => <article key={ticket.id} className="space-y-2 border-t border-border py-4">
      <h2 className="font-semibold">{ticket.guest.attendeeName}</h2><p>{ticket.guest.bookingItem.tierNameSnapshot}</p>
      <p className="break-all text-sm text-muted-foreground">{ticket.guest.bookingItem.booking.reference}</p>
      <p>{ticket.checkIn ? "Admitted · " + eventTime(ticket.checkIn.scannedAt) : ticket.voidedAt ? "Void" : "Pending admission"}</p>
      {!ticket.voidedAt && !ticket.checkIn && ticket.guest.bookingItem.booking.status === "CONFIRMED" && <form action={checkIn}><CsrfField />
        <input type="hidden" name="eventId" value={id} /><input type="hidden" name="ticketId" value={ticket.id} />
        <button className={buttonClass}>Admit verified attendee</button><p className="text-xs text-muted-foreground">Confirm the named guest against the roster before admitting.</p>
      </form>}
    </article>)}
    {rows.length > 50 && <Link href={"?" + new URLSearchParams({ q: search, after: rows[49].id })}>Next page</Link>}
  </>;
}
