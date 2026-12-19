import { CsrfField } from "@/components/csrf-field";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { database } from "@/server/db";
import { requireAdmin } from "@/server/access";
import { EventBanner } from "@/components/catalog/event-card";
import { EventSummary } from "@/components/catalog/event-summary";
import { moderateEvent } from "@/app/catalog-actions";
import { Field, Heading, Notice, buttonClass } from "../../../fields";

export default async function ViewEvent({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ status?: string }>;
}) {
  await requireAdmin();
  const id = z.uuid().safeParse((await params).id).data;
  if (!id) notFound();
  const event = await database().event.findUnique({ where: { id }, include: {
    tiers: true, category: true, banner: true, organizer: { select: { businessName: true } },
    reports: { where: { status: { not: "RESOLVED" } }, orderBy: { createdAt: "desc" }, take: 25 },
  } });
  if (!event) notFound();
  const decisions = {
    SUBMITTED: [["PUBLISHED", "Publish"], ["REJECTED", "Reject"]],
    PUBLISHED: [["PAUSED", "Pause listing"], ["DRAFT", "Return to draft"], ["CANCELLED", "Cancel event"]],
    PAUSED: [["PUBLISHED", "Republish"], ["DRAFT", "Return to draft"], ["CANCELLED", "Cancel event"]],
  }[event.status as string] ?? [];
  return <><Link href="/admin/events">All events</Link><Heading>{event.title}</Heading>
    <Notice status={(await searchParams).status} />
    <p>{event.organizer.businessName} · {event.status.toLowerCase()}</p>
    {event.reason && <p>Last review: {event.reason}</p>}
    {event.banner && <div className="overflow-hidden rounded-xl"><EventBanner banner={event.banner} hero /></div>}
    <EventSummary event={event} />
    <section className="space-y-3"><h2 className="text-xl font-semibold">Open reports</h2>
      {event.reports.length ? event.reports.map((item) => <p key={item.id} className="whitespace-pre-wrap break-words"><Link href={"/admin/reports/" + item.id}>{item.body}</Link></p>) : <p>No open reports.</p>}
    </section>
    {decisions.length > 0 && <form action={moderateEvent} className="grid gap-4 border-t border-border pt-4"><CsrfField />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="version" value={event.version} />
      <Field label="Decision reason" name="reason" required minLength={3} maxLength={500} />
      <div className="flex flex-wrap gap-3">{decisions.map(([value, label]) => <button key={value} className={buttonClass}
        name="decision" value={value}>{label}</button>)}</div>
    </form>}
  </>;
}
