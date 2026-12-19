import { CsrfField } from "@/components/csrf-field";
import { notFound } from "next/navigation";
import Link from "next/link";
import { EventBanner } from "@/components/catalog/event-card";
import { visibleEvent } from "@/server/catalog";
import { database } from "@/server/db";
import { eventTime } from "@/lib/catalog";
import { buttonClass, inputClass } from "@/app/(identity)/fields";
import { reportEvent } from "@/app/catalog-actions";
import { inventoryFilter, formatINR } from "@/lib/payment";
import { paidEnabled } from "@/server/razorpay";
import { eventAccount } from "@/server/operations";
import { saveWishlist } from "@/app/operations-actions";
import { ReviewForm } from "@/components/operations/review-form";

export default async function EventPage({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<{ status?: string }>;
}) {
  const { slug } = await params;
  const event = await database().event.findFirst({ where: { slug, ...visibleEvent }, include: {
    category: true, banner: true, tiers: { orderBy: { name: "asc" } },
    organizer: { select: { businessName: true } },
  } });
  if (!event) notFound();
  const now = new Date();
  const counts = await database().bookingItem.groupBy({ by: ["ticketTypeId"],
    where: { booking: { eventId: event.id, ...inventoryFilter(now) } }, _sum: { quantity: true } });
  const paid = paidEnabled();
  const available = event.tiers.map((tier) => ({
    ...tier, remaining: Math.max(0, tier.capacity - (counts.find((item) => item.ticketTypeId === tier.id)?._sum.quantity ?? 0)),
    open: (tier.pricePaise === 0 || paid) && tier.saleStart <= now && now < tier.saleEnd && now < event.startsAt,
  }));
  const [account, reviews, rating] = await Promise.all([
    eventAccount(event.id),
    database().review.findMany({ where: { eventId: event.id, status: "PUBLISHED", user: { status: "ACTIVE" } },
      select: { id: true, rating: true, body: true, updatedAt: true }, orderBy: { updatedAt: "desc" }, take: 10 }),
    database().review.aggregate({ where: { eventId: event.id, status: "PUBLISHED", user: { status: "ACTIVE" } }, _avg: { rating: true }, _count: true }),
  ]);
  return <article className="space-y-7">
    <div className="overflow-hidden rounded-2xl"><EventBanner banner={event.banner} hero /></div>
    <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
      <div className="space-y-6">
        <div className="space-y-2"><p className="font-semibold text-primary">{event.category.name}</p>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{event.title}</h1>
          <p className="text-muted-foreground">Organized by {event.organizer.businessName}</p></div>
        <section><h2 className="mb-2 text-xl font-semibold">About this event</h2><p className="whitespace-pre-wrap break-words">{event.description}</p></section>
        <section><h2 className="mb-2 text-xl font-semibold">Schedule</h2><p className="whitespace-pre-wrap break-words">{event.schedule}</p></section>
      </div>
      <aside className="space-y-4 self-start rounded-2xl border border-border bg-card p-5">
        <h2 className="text-xl font-semibold">When and where</h2>
        <p>{eventTime(event.startsAt)}<br />to {eventTime(event.endsAt)}</p>
        <p>{event.venue}<br />{event.address}<br />{event.city}</p>
        <h2 className="border-t border-border pt-4 text-xl font-semibold">Ticket types</h2>
        <ul className="space-y-2">{available.map((tier) => <li key={tier.id}>
          <span className="font-medium">{tier.name}</span> · {tier.pricePaise === 0 ? "Free" : formatINR(tier.pricePaise) + " (TEST)"}
          <p className="text-sm text-muted-foreground">{eventTime(tier.saleStart)} to {eventTime(tier.saleEnd)}</p>
          <p className="text-sm">{tier.remaining === 0 ? "Sold out" : tier.open ? tier.remaining + " places available" : "Sales closed or not yet open"}</p>
        </li>)}</ul>
        {available.some((tier) => tier.open && tier.remaining > 0) && <Link className={buttonClass + " block text-center"} href={"/checkout/" + event.id}>
          {available.some((tier) => tier.open && tier.pricePaise > 0 && tier.remaining > 0) ? "Book tickets" : "Book free tickets"}</Link>}
        {account.user?.verifiedAt ? <form action={saveWishlist}><CsrfField />
          <input type="hidden" name="id" value={event.id} /><input type="hidden" name="from" value="event" />
          <button name="action" value={account.saved ? "remove" : "save"} className="w-full rounded-lg border border-border px-3 py-2 text-sm font-semibold">
            {account.saved ? "Remove from wishlist" : "Save to wishlist"}
          </button>
        </form> : <Link className="text-sm underline" href={account.user ? "/verify-email" : "/login?returnTo=" + encodeURIComponent("/events/" + event.slug)}>{account.user ? "Verify email to save events" : "Sign in to save this event"}</Link>}
      </aside>
    </div>
    {(await searchParams).status === "reported" && <p role="status">Your report was received.</p>}
    <section className="space-y-4 max-w-3xl">
      <h2 className="text-2xl font-semibold">Attendee reviews</h2>
      {rating._count ? <p className="font-semibold text-primary">{rating._avg.rating?.toFixed(1)} of 5 · {rating._count} {rating._count === 1 ? "review" : "reviews"}</p> : <p>No published reviews yet.</p>}
      {reviews.map((review) => <article key={review.id} className="rounded-xl border border-border bg-card p-4 space-y-2">
        <p className="font-semibold">{review.rating}/5 · Verified attendee</p>
        <p className="whitespace-pre-wrap break-words">{review.body}</p>
      </article>)}
      {account.eligible && <ReviewForm eventId={event.id} review={account.review} />}
    </section>
    <details className="max-w-lg"><summary className="cursor-pointer text-sm font-medium underline">Report this event</summary>
      <form action={reportEvent} className="mt-3 grid gap-3"><CsrfField />
        <input name="id" type="hidden" value={event.id} />
        <label className="grid gap-2 text-sm">What should the moderation team review?
          <textarea className={inputClass} name="body" rows={3} minLength={10} maxLength={2000} required />
        </label>
        <button className={buttonClass}>Submit report</button>
      </form>
    </details>
  </article>;
}
