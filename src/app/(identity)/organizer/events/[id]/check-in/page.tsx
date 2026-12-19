import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireOrganizer } from "@/server/access";
import { database } from "@/server/db";
import { eventTime } from "@/lib/catalog";
import { Heading } from "../../../../fields";
import { Scanner } from "./scanner";
import { csrfForForm } from "@/components/csrf-field";

const results: Record<string, string> = {
  admitted: "Admitted. This ticket can no longer be used.",
  duplicate: "Already checked in.",
  invalid: "Invalid or void ticket for this event.",
  window: "Admission is closed or the listing is paused.",
};

export default async function CheckInPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ status?: string; time?: string }>;
}) {
  const { organizerId } = await requireOrganizer();
  const id = z.uuid().safeParse((await params).id).data;
  if (!id) notFound();
  const event = await database().event.findFirst({ where: { id, organizerId } });
  if (!event) notFound();
  const { status, time } = await searchParams;
  const scanned = time && Date.parse(time);
  return <><Link href={"/organizer/events/" + id + "/attendees"}>Attendee roster</Link>
    <Heading>Check-in · {event.title}</Heading>
    <p>Admission opens one hour before the event starts and closes at {eventTime(event.endsAt)}.</p>
    {status && Object.hasOwn(results, status) && <p role="status" className="rounded-xl border border-border bg-background p-4 font-semibold">
      {results[status]} {status === "duplicate" && typeof scanned === "number" && Number.isFinite(scanned) ? eventTime(new Date(scanned)) : ""}
    </p>}
    <Scanner eventId={id} csrf={await csrfForForm()} />
  </>;
}
