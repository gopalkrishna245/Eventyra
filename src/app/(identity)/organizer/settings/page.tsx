import { CsrfField } from "@/components/csrf-field";
import Link from "next/link";
import { requireOrganizer } from "@/server/access";
import { database } from "@/server/db";
import { updateOrganizerSettings } from "@/app/operations-actions";
import { Field, Heading, Notice, buttonClass } from "../../fields";

export default async function Settings({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { user, organizerId } = await requireOrganizer();
  const record = await database().organizerProfile.findUniqueOrThrow({ where: { id: organizerId }, select: { businessName: true, contact: true,
    user: { select: { bookingEmails: true } } } });
  return <><Heading>Organization settings</Heading><Notice status={(await searchParams).status} />
    <p className="font-semibold">{record.businessName}</p><p className="text-sm text-muted-foreground">Contact support to change your approved organization name.</p>
    <form action={updateOrganizerSettings} className="grid max-w-md gap-4"><CsrfField />
      <Field label="Business contact email" name="contact" type="email" required maxLength={254} defaultValue={record.contact} />
      <label className="flex items-center gap-3"><input name="bookingEmails" type="checkbox" defaultChecked={record.user.bookingEmails} />Email me updates for my personal bookings</label>
      <button className={buttonClass}>Save organization settings</button>
    </form>
    <p>{user.email} · <Link href="/account/profile">Personal profile and appearance</Link></p>
  </>;
}
