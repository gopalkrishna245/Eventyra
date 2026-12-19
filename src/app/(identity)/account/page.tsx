import Link from "next/link";
import { requireAccount } from "@/server/access";
import { Heading, Notice, type IdentityPage } from "../fields";
import { SignOut } from "./signout";
import { database } from "@/server/db";
import { Metrics } from "@/components/operations/metrics";
import { eventTime } from "@/lib/catalog";

export default async function Page({ searchParams }: IdentityPage) {
  const user = await requireAccount();
  const db = database();
  const [confirmed, tickets, unread, upcoming] = user.verifiedAt ? await Promise.all([
    db.booking.count({ where: { userId: user.id, status: "CONFIRMED" } }),
    db.digitalTicket.count({ where: { voidedAt: null, guest: { bookingItem: { booking: { userId: user.id, status: "CONFIRMED" } } } } }),
    db.notification.count({ where: { userId: user.id, readAt: null } }),
    db.booking.findMany({ where: { userId: user.id, status: "CONFIRMED", event: { startsAt: { gte: new Date() } } },
      orderBy: { event: { startsAt: "asc" } }, take: 4, select: { id: true, event: { select: { title: true, startsAt: true } } } }),
  ]) : [0, 0, 0, []] as const;
  return <><Heading>{user.name}</Heading><Notice status={(await searchParams).status} />
    <p>{user.email}</p>
    {!user.verifiedAt ? <Link href="/verify-email">Verify your email to use your account</Link> : <>
      <Metrics items={[{ label: "Confirmed bookings", value: confirmed }, { label: "Issued tickets", value: tickets }, { label: "Unread notifications", value: unread }]} />
      <section className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">Upcoming bookings</h2><Link href="/account/bookings">View history</Link></div>
        {upcoming.length ? upcoming.map((booking) => <article key={booking.id} className="rounded-xl border border-border p-4">
          <Link className="font-semibold" href={"/account/bookings/" + booking.id}>{booking.event.title}</Link>
          <p className="text-sm text-muted-foreground">{eventTime(booking.event.startsAt)}</p>
        </article>) : <p className="rounded-xl border border-border p-4">No upcoming bookings. <Link href="/explore">Discover events</Link>.</p>}
      </section>
    </>}
    <SignOut /></>;
}
