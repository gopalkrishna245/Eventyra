import Link from "next/link";
import { z } from "zod";
import { requireAdmin } from "@/server/access";
import { database } from "@/server/db";
import { Heading, buttonClass, inputClass } from "../../fields";

export default async function Reports({ searchParams }: { searchParams: Promise<{ after?: string; filter?: string }> }) {
  await requireAdmin();
  const { after, filter } = await searchParams;
  const cursor = z.uuid().safeParse(after).data;
  const selected = z.enum(["ACTIVE", "ALL", "OPEN", "IN_REVIEW", "ESCALATED", "RESOLVED"]).safeParse(filter).data ?? "ACTIVE";
  const reports = await database().eventReport.findMany({ where: { ...(selected === "ACTIVE" ? { status: { not: "RESOLVED" } } :
    selected === "ALL" ? {} : { status: selected }), ...(cursor && { id: { lt: cursor } }) },
    orderBy: { id: "desc" }, take: 26, include: { event: { select: { title: true } } },
  });
  return <><Heading>Reports and contact requests</Heading><Link href="/admin">Administration</Link>
    <form className="flex gap-3 items-end"><label className="grid gap-2 text-sm">Case status<select name="filter" defaultValue={selected} className={inputClass}>
      <option value="ACTIVE">Unresolved</option>{["ALL", "OPEN", "IN_REVIEW", "ESCALATED", "RESOLVED"].map((item) => <option key={item} value={item}>{item.replace("_", " ").toLowerCase()}</option>)}</select></label>
      <button className={buttonClass}>Filter</button></form>
    {!reports.length && <p>No matching cases.</p>}
    {reports.slice(0, 25).map((report) => <article key={report.id} className="space-y-2 border-t border-border py-4">
      <h2 className="font-semibold"><Link href={"/admin/reports/" + report.id}>{report.subject}</Link></h2>
      <p className="text-sm">{report.status.replace("_", " ").toLowerCase()}</p>
      {report.eventId && <Link href={`/admin/events/${report.eventId}`}>{report.event?.title}</Link>}
      {report.replyEmail && <p>Reply email: {report.replyEmail}</p>}
      <p className="whitespace-pre-wrap break-words">{report.body}</p>
    </article>)}
    {reports.length > 25 && <Link href={"?" + new URLSearchParams({ filter: selected, after: reports[24].id })}>Next page</Link>}
  </>;
}
