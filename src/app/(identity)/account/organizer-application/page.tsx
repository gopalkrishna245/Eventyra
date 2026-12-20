import { CsrfField } from "@/components/csrf-field";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAccount } from "@/server/access";
import { database } from "@/server/db";
import { applyOrganizer } from "../../actions";
import { buttonClass, Field, Heading, Notice, type IdentityPage } from "../../fields";

export default async function Page({ searchParams }: IdentityPage) {
  const user = await requireAccount();
  if (!user.verifiedAt || user.role === "ADMIN") redirect("/account?status=forbidden");
  const record = await database().organizerProfile.findUnique({ where: { userId: user.id } });
  return <><Heading>Organizer application</Heading><Notice status={(await searchParams).status} />
    <p className="max-w-xl text-muted-foreground">Apply to host events. Once your organizer account is approved, you can create and submit your event listings.</p>
    {record && <div><p>Status: {record.status.toLowerCase()}</p>{record.reason && <p>{record.reason}</p>}</div>}
    {record?.status === "APPROVED" && user.role === "ORGANIZER" && <Link className={buttonClass + " no-underline!"} href="/organizer/events/new">Create event</Link>}
    {(!record || record.status === "REJECTED") && <form action={applyOrganizer} className="grid max-w-md gap-4"><CsrfField />
      <Field label="Organization name" name="businessName" defaultValue={record?.businessName} required maxLength={100} />
      <Field label="Business email" name="contact" type="email" defaultValue={record?.contact ?? user.email} required maxLength={254} />
      <button className={buttonClass}>Submit application</button>
    </form>}
    <Link href="/account">Back to account</Link></>;
}
