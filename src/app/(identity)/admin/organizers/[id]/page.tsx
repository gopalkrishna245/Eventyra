import { CsrfField } from "@/components/csrf-field";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/server/access";
import { database } from "@/server/db";
import { decideApplication } from "../../../actions";
import { Field, Heading, Notice, buttonClass } from "../../../fields";

export default async function OrganizerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ status?: string }> }) {
  await requireAdmin();
  const id = z.uuid().safeParse((await params).id).data;
  if (!id) notFound();
  const record = await database().organizerProfile.findUnique({ where: { id }, include: {
    user: { select: { id: true, email: true, status: true } }, decisionBy: { select: { name: true } },
    events: { orderBy: { startsAt: "desc" }, take: 25, select: { id: true, title: true, status: true } },
  } });
  if (!record) notFound();
  return <><Link href="/admin/organizers">All organizers</Link><Heading>{record.businessName}</Heading><Notice status={(await searchParams).status} />
    <p>{record.status.toLowerCase()} · Account {record.user.status.toLowerCase()}</p>
    <p><Link href={"/admin/users/" + record.user.id}>{record.user.email}</Link> · Contact {record.contact}</p>
    {record.reason && <p>Last decision: {record.reason} · {record.decisionBy?.name ?? "System"}</p>}
    {(record.status === "PENDING" || record.status === "APPROVED") && <form action={decideApplication} className="grid gap-3"><CsrfField />
      <input type="hidden" name="id" value={id} /><input type="hidden" name="version" value={record.version} />
      <Field label="Decision reason" name="reason" required minLength={3} maxLength={500} />
      <div className="flex flex-wrap gap-2">{record.status === "PENDING" ? <>
        <button className={buttonClass} name="decision" value="APPROVED">Approve</button>
        <button className={buttonClass} name="decision" value="REJECTED">Reject</button>
      </> : <button className={buttonClass} name="decision" value="REVOKED">Revoke access</button>}</div>
    </form>}
    <h2 className="font-semibold">Recent listings</h2>
    {!record.events.length && <p>No events.</p>}
    {record.events.map((event) => <p key={event.id}><Link href={"/admin/events/" + event.id}>{event.title} · {event.status}</Link></p>)}
  </>;
}
