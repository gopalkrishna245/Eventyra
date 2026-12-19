import Link from "next/link";
import { z } from "zod";
import { requireAccount } from "@/server/access";
import { database } from "@/server/db";
import { eventTime } from "@/lib/catalog";
import { Heading } from "../../fields";
import { formatINR } from "@/lib/payment";

export default async function Bookings({ searchParams }: { searchParams: Promise<{ after?: string }> }) {
  const user = await requireAccount();
  const cursor = z.uuid().safeParse((await searchParams).after).data;
  const rows = await database().booking.findMany({ where: { userId: user.id },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }], ...(cursor && { cursor: { id: cursor }, skip: 1 }), take: 26,
    include: { event: { select: { title: true, startsAt: true } }, items: { select: { quantity: true } } },
  });
  return <><Heading>My bookings</Heading><Link href="/account">Account</Link>
    {!rows.length && <p>No bookings yet. <Link href="/explore">Explore events</Link></p>}
    {rows.slice(0, 25).map((booking) => <article key={booking.id} className="space-y-2 border-t border-border py-4">
      <Link className="text-xl font-semibold" href={"/account/bookings/" + booking.id}>{booking.event.title}</Link>
      <p>{eventTime(booking.event.startsAt)} · {booking.items.reduce((n, item) => n + item.quantity, 0)} places</p>
      <p className="text-sm text-muted-foreground">{booking.status === "HELD" && booking.expiresAt && booking.expiresAt <= new Date() ? "expired" : booking.status.toLowerCase()} · {booking.totalPaise ? formatINR(booking.totalPaise) + " (TEST)" : "Free"}</p>
    </article>)}
    {rows.length > 25 && <Link href={"?after=" + rows[24].id}>Next page</Link>}
  </>;
}
