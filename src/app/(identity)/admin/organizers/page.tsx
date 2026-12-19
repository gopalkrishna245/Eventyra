import { CsrfField } from "@/components/csrf-field";
import Link from "next/link";
import { z } from "zod";
import { requireAdmin } from "@/server/access";
import { database } from "@/server/db";
import { decideApplication } from "../../actions";
import { buttonClass, Field, Heading, Notice, inputClass, type IdentityPage } from "../../fields";

export default async function Page({ searchParams }: { searchParams: Promise<Awaited<IdentityPage["searchParams"]> & { filter?: string }> }) {
  await requireAdmin();
  const { status, after, filter } = await searchParams;
  const selected = z.enum(["ACTIVE", "ALL", "PENDING", "APPROVED", "REJECTED", "REVOKED"]).safeParse(filter).data ?? "ACTIVE";
  const cursor = z.uuid().safeParse(after).data;
  const records = await database().organizerProfile.findMany({
    where: { ...(selected === "ACTIVE" ? { status: { in: ["PENDING", "APPROVED"] } } : selected === "ALL" ? {} : { status: selected }), ...(cursor && { id: { gt: cursor } }) },
    orderBy: { id: "asc" }, take: 26, include: { user: { select: { email: true } } },
  });
  return <><Heading>Organizer approvals</Heading><Notice status={status} />
    <form className="flex flex-wrap items-end gap-3"><label className="grid gap-2 text-sm">Application status<select name="filter" defaultValue={selected} className={inputClass}>
      <option value="ACTIVE">Pending and approved</option>{["ALL", "PENDING", "APPROVED", "REJECTED", "REVOKED"].map((item) => <option key={item} value={item}>{item.toLowerCase()}</option>)}
    </select></label><button className={buttonClass}>Filter</button></form>
    {records.slice(0, 25).map((record) => <section key={record.id} className="grid gap-3 border-t border-border py-4">
      <h2 className="font-semibold"><Link href={"/admin/organizers/" + record.id}>{record.businessName}</Link></h2>
      <p>{record.user.email} · {record.status.toLowerCase()}</p><p>Contact {record.contact}</p>
      {(record.status === "PENDING" || record.status === "APPROVED") && <form action={decideApplication} className="grid gap-3"><CsrfField />
        <input type="hidden" name="id" value={record.id} />
        <input type="hidden" name="version" value={record.version} />
        <Field label="Decision reason" name="reason" required minLength={3} maxLength={500} />
        <div className="flex flex-wrap gap-2">{record.status === "PENDING" ? <>
          <button className={buttonClass} name="decision" value="APPROVED">Approve</button>
          <button className={buttonClass} name="decision" value="REJECTED">Reject</button>
        </> : <button className={buttonClass} name="decision" value="REVOKED">Revoke access</button>}</div>
      </form>}
    </section>)}
    {!records.length && <p>No applications on this page.</p>}
    {records.length > 25 && <p><Link href={"/admin/organizers?" + new URLSearchParams({ filter: selected, after: records[24].id })}>Next page</Link></p>}
    <Link href="/admin">Back to administration</Link></>;
}
