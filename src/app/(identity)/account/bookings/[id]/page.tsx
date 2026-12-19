import { CsrfField } from "@/components/csrf-field";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAccount } from "@/server/access";
import { database } from "@/server/db";
import { eventTime } from "@/lib/catalog";
import { canCancel } from "@/lib/admission";
import { cancelBooking } from "@/app/admission-actions";
import { Heading, buttonClass } from "../../../fields";
import { formatINR } from "@/lib/payment";
import { paidEnabled } from "@/server/razorpay";
import { Pay } from "./pay";

export default async function BookingDetail({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ status?: string }>;
}) {
  const user = await requireAccount();
  const id = z.uuid().safeParse((await params).id).data;
  if (!id) notFound();
  const booking = await database().booking.findFirst({ where: { id, userId: user.id }, include: {
    event: true, paymentOrder: { include: { payments: { include: { refund: true } } } },
    items: { include: { guests: { include: { ticket: { select: { id: true, voidedAt: true, checkIn: true } } } } } },
  } });
  if (!booking) notFound();
  const admitted = booking.items.some((item) => item.guests.some((guest) => guest.ticket?.checkIn));
  const { status } = await searchParams;
  const held = booking.status === "HELD" && booking.expiresAt && booking.expiresAt > new Date();
  const label = booking.status === "CONFIRMED" ? "Booking confirmed" : booking.status === "CANCELLED" ? "Booking cancelled" :
    held ? "Reservation held · Awaiting payment" : "Reservation expired";
  return <><Link href="/account/bookings">My bookings</Link><Heading>{booking.event.title}</Heading>
    <p className="text-xl font-semibold">{label}</p>
    <p className="break-all text-sm text-muted-foreground">{booking.reference}</p>
    <p>{eventTime(booking.event.startsAt)} · {booking.event.venue}</p>
    <p>Total {formatINR(booking.totalPaise)} · {booking.termsVersion} terms</p>
    {held && booking.expiresAt && <p>Reserved until {eventTime(booking.expiresAt)}.</p>}
    {held && booking.expiresAt && paidEnabled() && <Pay id={id} expiresAt={booking.expiresAt.toISOString()} />}
    {booking.paymentOrder && <section className="space-y-3 border border-border rounded-xl p-4">
      <h2 className="font-semibold">Test payment status</h2>
      <p>{booking.paymentOrder.status === "REVIEW" ? "Payment under review" : booking.paymentOrder.status.toLowerCase()}</p>
      {booking.paymentOrder.payments.map((payment) => <div key={payment.id} className="space-y-1 text-sm">
        <p>{payment.status.toLowerCase()} · {payment.currency} {payment.amountPaise / 100}</p>
        {payment.refund && <p>Refund {payment.refund.status.toLowerCase()} · {formatINR(payment.refund.amountPaise)}</p>}
      </div>)}
      {booking.status === "CONFIRMED" && booking.totalPaise > 0 && <p className="text-sm">Confirmed paid bookings are final for voluntary changes.</p>}
    </section>}
    {status === "closed" && <p role="status">Cancellation is unavailable after the event starts or any guest checks in.</p>}
    <ul className="divide-y divide-border">{booking.items.flatMap((item) => item.guests.map((guest) => <li key={guest.id} className="space-y-1 py-3">
      <p className="font-semibold">{guest.attendeeName}</p><p>{item.tierNameSnapshot}</p>
      {guest.ticket && <Link className="text-primary" href={"/account/tickets/" + guest.ticket.id}>{guest.ticket.checkIn ? "View admitted ticket" : "View ticket"}</Link>}
    </li>))}</ul>
    {(held || (booking.status === "CONFIRMED" && booking.totalPaise === 0 && canCancel(new Date(), booking.event.startsAt, admitted))) && <form action={cancelBooking}><CsrfField />
      <input type="hidden" name="id" value={id} /><button className={buttonClass}>{held ? "Release reservation" : "Cancel entire booking"}</button>
    </form>}
  </>;
}
