import Link from "next/link";
import { requireAdmin } from "@/server/access";
import { Heading } from "../fields";
import { database } from "@/server/db";
import { Metrics, LedgerMetrics } from "@/components/operations/metrics";
import { ledger, totals } from "@/server/analytics";
import { reportRange } from "@/lib/reporting";

export default async function Page() {
  await requireAdmin();
  const db = database();
  const [users, organizers, events, applications, approvals, reports, reviews, refunds, webhookCases, days] = await Promise.all([
    db.user.count(), db.organizerProfile.count({ where: { status: "APPROVED" } }), db.event.count(),
    db.organizerProfile.count({ where: { status: "PENDING" } }), db.event.count({ where: { status: "SUBMITTED" } }),
    db.eventReport.count({ where: { status: { not: "RESOLVED" } } }), db.review.count({ where: { status: "PENDING" } }),
    db.refund.count({ where: { status: { in: ["PENDING", "FAILED"] } } }),
    db.webhookReceipt.count({ where: { state: "REVIEW" } }), ledger(reportRange(undefined, undefined)),
  ]);
  return <><Heading>Administration</Heading><Metrics items={[{ label: "Registered users", value: users },
    { label: "Approved organizers", value: organizers }, { label: "Event listings", value: events }]} />
    <section className="space-y-3"><h2 className="text-xl font-semibold">Operations queue</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {[[applications, "Organizer applications", "/admin/organizers"], [approvals, "Event approvals", "/admin/event-approvals"],
          [reports, "Unresolved cases", "/admin/reports"], [reviews, "Pending reviews", "/admin/reviews"],
          [refunds, "Pending or failed refunds", "/admin/payments"], [webhookCases, "Webhook review cases", "/admin/payments"]].map(([count, label, href]) =>
          <Link key={String(label)} href={String(href)} className="flex items-center justify-between rounded-xl border border-border p-4 no-underline!">
            <span>{label}</span><span className="text-xl font-semibold tabular-nums text-primary">{count}</span></Link>)}
      </div>
    </section>
    <h2 className="text-xl font-semibold">Last 30 days · TEST ledger</h2><LedgerMetrics values={totals(days)} /><Link href="/admin/analytics">Open platform analytics</Link>
  </>;
}
