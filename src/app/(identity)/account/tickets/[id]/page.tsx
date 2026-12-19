import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAccount } from "@/server/access";
import { database } from "@/server/db";
import { eventTime } from "@/lib/catalog";
import { revealTicket } from "@/server/ticket-token";
import { Heading } from "../../../fields";

export default async function Ticket({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireAccount();
  const id = z.uuid().safeParse((await params).id).data;
  if (!id) notFound();
  const ticket = await database().digitalTicket.findFirst({ where: { id, guest: { bookingItem: { booking: { userId: user.id } } } },
    include: { checkIn: true, guest: { include: { bookingItem: { include: { booking: { include: { event: true } } } } } } } });
  if (!ticket) notFound();
  const item = ticket.guest.bookingItem;
  const active = !ticket.voidedAt && !ticket.checkIn && item.booking.status === "CONFIRMED" && item.booking.event.status === "PUBLISHED";
  return <><Link href={"/account/bookings/" + item.booking.id}>Booking details</Link><Heading>{item.booking.event.title}</Heading>
    <p className="text-xl font-semibold">{ticket.guest.attendeeName}</p>
    <p>{item.tierNameSnapshot} · {eventTime(item.booking.event.startsAt)} · {item.booking.event.venue}</p>
    {active ? <div className="max-w-sm space-y-3 rounded-2xl border border-border p-4">
      {/* eslint-disable-next-line @next/next/no-img-element -- Private QR response is never image-optimized or cached. */}
      <img src={"/api/tickets/" + ticket.id + "/qr"} width={300} height={300} alt="Private admission QR code" className="mx-auto w-full rounded-xl bg-white" />
      <p className="text-sm">Show this QR at the entrance. Keep it private.</p>
      <details><summary>Manual admission code</summary><code className="block break-all text-sm">{revealTicket(ticket)}</code></details>
    </div> : <p role="status">{ticket.checkIn ? "Already admitted at " + eventTime(ticket.checkIn.scannedAt) : "Admission unavailable."}</p>}
  </>;
}
