import Link from "next/link";
import { z } from "zod";
import { requireAccount } from "@/server/access";
import { database } from "@/server/db";
import { Heading } from "../../fields";

export default async function Tickets({ searchParams }: { searchParams: Promise<{ after?: string }> }) {
  const user = await requireAccount();
  const cursor = z.uuid().safeParse((await searchParams).after).data;
  const rows = await database().digitalTicket.findMany({ where: { guest: { bookingItem: { booking: { userId: user.id } } },
      ...(cursor && { id: { gt: cursor } }) },
    orderBy: { id: "asc" }, take: 26, select: { id: true, voidedAt: true, checkIn: true,
      guest: { select: { attendeeName: true, bookingItem: { select: { booking: { select: { event: { select: { title: true } } } } } } } } },
  });
  return <><Heading>My tickets</Heading><Link href="/account">Account</Link>
    {!rows.length && <p>No tickets yet.</p>}
    {rows.slice(0, 25).map((ticket) => <article key={ticket.id} className="space-y-2 border-t border-border py-4">
      <Link className="font-semibold" href={"/account/tickets/" + ticket.id}>{ticket.guest.bookingItem.booking.event.title} · {ticket.guest.attendeeName}</Link>
      <p>{ticket.checkIn ? "Admitted" : ticket.voidedAt ? "Void" : "Issued"}</p>
    </article>)}
    {rows.length > 25 && <Link href={"?after=" + rows[24].id}>Next page</Link>}
  </>;
}
