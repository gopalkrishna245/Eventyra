import { CsrfField } from "@/components/csrf-field";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/server/access";
import { database } from "@/server/db";
import { resolveReport } from "@/app/operations-actions";
import { Heading, Notice, buttonClass, inputClass } from "../../../fields";
import { eventTime } from "@/lib/catalog";

const choices: Record<string, { value: string; label: string }[]> = {
  OPEN: [{ value: "IN_REVIEW", label: "Take case" }, { value: "ESCALATED", label: "Escalate" }, { value: "RESOLVED", label: "Resolve" }],
  IN_REVIEW: [{ value: "ESCALATED", label: "Escalate" }, { value: "RESOLVED", label: "Resolve" }, { value: "OPEN", label: "Return to queue" }],
  ESCALATED: [{ value: "IN_REVIEW", label: "Take case" }, { value: "RESOLVED", label: "Resolve" }, { value: "OPEN", label: "Return to queue" }],
  RESOLVED: [{ value: "OPEN", label: "Reopen case" }],
};

export default async function Report({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ status?: string }>;
}) {
  await requireAdmin();
  const id = z.uuid().safeParse((await params).id).data;
  if (!id) notFound();
  const report = await database().eventReport.findUnique({ where: { id }, include: {
    event: { select: { title: true } }, user: { select: { email: true } }, assignee: { select: { name: true } },
  } });
  if (!report) notFound();
  const history = await database().auditLog.findMany({ where: { targetId: id, action: { startsWith: "REPORT_" } },
    orderBy: { createdAt: "desc" }, take: 50, include: { actor: { select: { name: true } } } });
  return <><Link href="/admin/reports">All reports</Link><Heading>{report.subject}</Heading><Notice status={(await searchParams).status} />
    <p>{report.status.replace("_", " ").toLowerCase()} · {eventTime(report.createdAt)}</p>
    <p>Reporter: {report.user?.email ?? report.replyEmail ?? "Unavailable"}</p>
    {report.eventId && <Link href={"/admin/events/" + report.eventId}>{report.event?.title}</Link>}
    <p className="whitespace-pre-wrap break-words rounded-xl border border-border bg-background p-4">{report.body}</p>
    <p>Assigned to: {report.assignee?.name ?? "Unassigned"}</p>
    {report.resolution && <p>Current case note: {report.resolution}</p>}
    <form action={resolveReport} className="grid gap-4"><CsrfField />
      <input type="hidden" name="id" value={id} /><input type="hidden" name="version" value={report.version} />
      <label className="grid gap-2 text-sm font-medium">Case note<textarea name="reason" className={inputClass} rows={3} required minLength={3} maxLength={500} /></label>
      <div className="flex flex-wrap gap-2">{choices[report.status]?.map((choice) => <button className={buttonClass} key={choice.value}
        name="state" value={choice.value}>{choice.label}</button>)}</div>
    </form>
    <section className="space-y-2"><h2 className="font-semibold">Case history</h2>
      {history.map((log) => <div key={log.id} className="border-t border-border py-2"><p>{log.action.replace("REPORT_", "").replace("_", " ")} · {log.reason}</p>
        <p className="text-xs text-muted-foreground">{log.actor?.name ?? "System"} · {eventTime(log.createdAt)}</p></div>)}
      {!history.length && <p>No decisions yet.</p>}
    </section>
  </>;
}
