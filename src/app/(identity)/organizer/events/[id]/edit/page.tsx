import { CsrfField } from "@/components/csrf-field";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireOrganizer } from "@/server/access";
import { categories } from "@/server/catalog";
import { database } from "@/server/db";
import { isEditable } from "@/lib/catalog";
import { EventBanner } from "@/components/catalog/event-card";
import { EventSummary } from "@/components/catalog/event-summary";
import { deleteBanner, submitEvent, uploadBanner } from "@/app/catalog-actions";
import { Field, Heading, buttonClass } from "../../../../fields";
import { EventEditor } from "../../editor";

const notices: Record<string, string> = {
  saved: "Draft updated.", submitted: "Event submitted for review.",
  conflict: "The event changed or is no longer eligible for that action.",
  invalid: "Check event dates, tier names, sale windows and total capacity.",
  media: "Banner upload failed. Use a JPEG, PNG or WebP image up to 3 MB and enter a description.",
};

export default async function EditEvent({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ status?: string }>;
}) {
  const { organizerId } = await requireOrganizer();
  const id = z.uuid().safeParse((await params).id).data;
  if (!id) notFound();
  const event = await database().event.findFirst({
    where: { id, organizerId }, include: { banner: true, tiers: { orderBy: { name: "asc" } }, category: true },
  });
  if (!event) notFound();
  const { status } = await searchParams;
  const keys = <><input type="hidden" name="id" value={id} /><input type="hidden" name="version" value={event.version} /></>;
  return <>
    <Link href="/organizer/events">My events</Link><Heading>{event.title}</Heading>
    <p>Status: {event.status.toLowerCase()}</p>
    {event.reason && <p className="rounded-lg border border-border p-3">Review reason: {event.reason}</p>}
    {status && Object.hasOwn(notices, status) && <p role="status">{notices[status]}</p>}
    {event.banner && <div className="overflow-hidden rounded-xl"><EventBanner banner={event.banner} hero /></div>}
    {isEditable(event.status) ? <>
      <EventEditor event={event} categories={await categories()} />
      <section className="space-y-3 border-t border-border pt-5">
        <h2 className="text-xl font-semibold">Event banner</h2>
        <form action={uploadBanner} className="grid gap-3"><CsrfField />
          {keys}
          <Field label="Choose image (JPEG, PNG or WebP, up to 3 MB)" name="banner" type="file" accept="image/jpeg,image/png,image/webp" required />
          <Field label="Describe the image" name="alt" defaultValue={event.banner?.alt} required minLength={3} maxLength={160} />
          <button className={buttonClass}>{event.banner ? "Replace banner" : "Upload banner"}</button>
        </form>
        {event.banner && <form action={deleteBanner}><CsrfField />{keys}<button className="underline">Remove banner</button></form>}
      </section>
      <form action={submitEvent} className="border-t border-border pt-5"><CsrfField />
        {keys}<button className={buttonClass}>Submit for review</button>
      </form>
    </> : <EventSummary event={event} />}
    {event.status === "PUBLISHED" && <Link href={`/events/${event.slug}`}>Open public listing</Link>}
    <div className="flex flex-wrap gap-4"><Link href={`/organizer/events/${event.id}/attendees`}>Attendee roster</Link>
      <Link href={`/organizer/events/${event.id}/tickets`}>Ticket management</Link>
      <Link href={`/organizer/events/${event.id}/check-in`}>Check-in</Link></div>
  </>;
}
