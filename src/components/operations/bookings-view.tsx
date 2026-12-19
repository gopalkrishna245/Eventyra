import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAdmin, requireOrganizer } from "@/server/access";
import { database } from "@/server/db";
import { eventTime } from "@/lib/catalog";
import { formatINR } from "@/lib/payment";
import { Heading, Field, buttonClass, inputClass } from "@/app/(identity)/fields";

type Scope = "admin" | "organizer";
const choices = ["ALL", "CONFIRMED", "HELD", "EXPIRED", "CANCELLED"] as const;
async function scopeId(scope: Scope) {
  if (scope === "admin") { await requireAdmin(); return undefined; }
  return (await requireOrganizer()).organizerId;
}

export async function BookingsView({ scope, query }: { scope: Scope; query: { q?: string; filter?: string; after?: string } }) {
  const organizerId = await scopeId(scope);
  const search = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const status = z.enum(choices).safeParse(query.filter).data ?? "ALL";
  const cursor = z.uuid().safeParse(query.after).data;
  const rows = await database().booking.findMany({ where: {
    ...(organizerId && { event: { organizerId } }), ...(status !== "ALL" && { status }),
    ...(search && { OR: [{ reference: { contains: search, mode: "insensitive" } }, { event: { title: { contains: search, mode: "insensitive" } } }] }),
  }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], ...(cursor && { cursor: { id: cursor }, skip: 1 }), take: 26,
    select: { id: true, reference: true, status: true, expiresAt: true, totalPaise: true, createdAt: true,
      event: { select: { title: true } }, items: { select: { quantity: true } } } });
  return <><Heading>{scope === "admin" ? "Booking management" : "Event bookings"}</Heading>
    <form className="flex flex-wrap items-end gap-3">
      <Field label="Event or booking reference" name="q" defaultValue={search} maxLength={100} />
      <label className="grid gap-1.5 text-sm font-medium">Booking status<select name="filter" className={inputClass} defaultValue={status}>
        {choices.map((choice) => <option key={choice} value={choice}>{choice.toLowerCase()}</option>)}</select></label>
      <button className={buttonClass}>Search bookings</button>
    </form>
    {!rows.length && <p>No bookings match this search.</p>}
    <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-left text-sm">
      <thead><tr className="border-b border-border [&_th]:p-2"><th>Booking</th><th>Created (IST)</th><th>Places</th><th>Status</th><th>Amount</th></tr></thead>
      <tbody>{rows.slice(0, 25).map((booking) => <tr key={booking.id} className="border-b border-border [&_td]:p-2">
        <td><Link className="font-semibold" href={`/${scope}/bookings/${booking.id}`}>{booking.event.title}</Link><p className="break-all text-xs text-muted-foreground">{booking.reference}</p></td>
        <td>{eventTime(booking.createdAt)}</td><td>{booking.items.reduce((n, item) => n + item.quantity, 0)}</td>
        <td>{booking.status === "HELD" && booking.expiresAt && booking.expiresAt <= new Date() ? "expired" : booking.status.toLowerCase()}</td>
        <td>{formatINR(booking.totalPaise)}</td>
      </tr>)}</tbody>
    </table></div>
    {rows.length > 25 && <Link href={"?" + new URLSearchParams({ q: search, filter: status, after: rows[24].id })}>Next page</Link>}
  </>;
}

export async function BookingInspection({ scope, id: supplied }: { scope: Scope; id: string }) {
  const organizerId = await scopeId(scope);
  const id = z.uuid().safeParse(supplied).data;
  if (!id) notFound();
  const booking = await database().booking.findFirst({ where: { id, ...(organizerId && { event: { organizerId } }) },
    select: { reference: true, status: true, totalPaise: true, createdAt: true, confirmedAt: true, expiresAt: true, cancelledAt: true,
      event: { select: { id: true, title: true, startsAt: true } },
      user: { select: { name: true, ...(scope === "admin" && { email: true }) } },
      items: { select: { tierNameSnapshot: true, quantity: true, unitPaise: true,
        guests: { select: { attendeeName: true, ticket: { select: { voidedAt: true, checkIn: { select: { scannedAt: true } } } } } } } },
      paymentOrder: { select: { status: true, providerOrderId: true, errorCode: true, payments: { select: {
        providerPaymentId: true, amountPaise: true, currency: true, status: true, capturedAt: true, reviewReason: true,
        refund: { select: { status: true, amountPaise: true, completedAt: true, errorCode: true } },
      } } } },
    } });
  if (!booking) notFound();
  return <><Link href={`/${scope}/bookings`}>All bookings</Link><Heading>{booking.event.title}</Heading>
    <p className="break-all text-sm text-muted-foreground">{booking.reference}</p>
    <dl className="grid gap-3 sm:grid-cols-2 rounded-xl border border-border p-4">
      <div><dt className="text-sm text-muted-foreground">Purchaser</dt><dd>{booking.user.name}{scope === "admin" && booking.user.email ? " · " + booking.user.email : ""}</dd></div>
      <div><dt className="text-sm text-muted-foreground">Status</dt><dd>{booking.status === "HELD" && booking.expiresAt && booking.expiresAt <= new Date() ? "EXPIRED" : booking.status}</dd></div>
      <div><dt className="text-sm text-muted-foreground">Total (INR)</dt><dd>{formatINR(booking.totalPaise)}</dd></div>
      <div><dt className="text-sm text-muted-foreground">Created</dt><dd>{eventTime(booking.createdAt)}</dd></div>
      {booking.confirmedAt && <div><dt className="text-sm text-muted-foreground">Confirmed</dt><dd>{eventTime(booking.confirmedAt)}</dd></div>}
      {booking.expiresAt && <div><dt className="text-sm text-muted-foreground">Reservation deadline</dt><dd>{eventTime(booking.expiresAt)}</dd></div>}
      {booking.cancelledAt && <div><dt className="text-sm text-muted-foreground">Cancelled</dt><dd>{eventTime(booking.cancelledAt)}</dd></div>}
    </dl>
    <h2 className="text-xl font-semibold">Attendees</h2>
    {booking.items.map((item) => <section key={item.tierNameSnapshot} className="space-y-2 border-t border-border pt-3">
      <h3 className="font-semibold">{item.tierNameSnapshot} · {item.quantity} × {formatINR(item.unitPaise)}</h3>
      <ul className="space-y-2">{item.guests.map((guest, index) => <li key={index}>{guest.attendeeName} · {
        guest.ticket?.checkIn ? "Admitted " + eventTime(guest.ticket.checkIn.scannedAt) :
          guest.ticket?.voidedAt ? "Void" : guest.ticket ? "Issued" : "Awaiting confirmation"}</li>)}</ul>
    </section>)}
    {booking.paymentOrder && <section className="space-y-3 rounded-xl border border-border p-4">
      <h2 className="font-semibold">Test payment ledger · {booking.paymentOrder.status}</h2>
      {scope === "admin" && <p className="break-all text-xs">{booking.paymentOrder.providerOrderId} · {booking.paymentOrder.errorCode}</p>}
      {booking.paymentOrder.payments.map((payment) => <div key={payment.providerPaymentId} className="text-sm space-y-1">
        <p>{scope === "admin" && payment.providerPaymentId + " · "}{payment.status} · {payment.currency} {payment.amountPaise / 100}</p>
        {payment.reviewReason && <p>Review: {payment.reviewReason}</p>}
        {payment.refund && <p>Refund {payment.refund.status} · {formatINR(payment.refund.amountPaise)} {payment.refund.errorCode}</p>}
      </div>)}
    </section>}
    {scope === "organizer" ? <Link href={"/organizer/events/" + booking.event.id + "/attendees"}>Open roster</Link> : <Link href="/admin/payments">Payment and refund review</Link>}
  </>;
}
