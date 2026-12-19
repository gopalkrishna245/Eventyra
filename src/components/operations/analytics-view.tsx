import { formatINR } from "@/lib/payment";
import { reportRange } from "@/lib/reporting";
import { totals, type LedgerDay } from "@/server/analytics";
import { Heading, Field, inputClass, buttonClass } from "@/app/(identity)/fields";
import { LedgerMetrics } from "./metrics";
import { LedgerCharts } from "./charts";

export function AnalyticsView({ days, range, events, selected }: {
  days: LedgerDay[]; range: ReturnType<typeof reportRange>; events?: { id: string; title: string }[]; selected?: string;
}) {
  const amount = totals(days);
  return <><Heading>Analytics</Heading>
    <p className="text-sm text-muted-foreground">IST reporting dates · Razorpay TEST records</p>
    <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <Field label="From date" name="from" type="date" defaultValue={range.from} required />
      <Field label="Through date" name="through" type="date" defaultValue={range.through} required />
      {events && <label className="grid gap-1.5 text-sm font-medium">Event<select className={inputClass} name="event" defaultValue={selected ?? ""}>
        <option value="">All events</option>{events.map((event) => <option key={event.id} value={event.id}>{event.title}</option>)}
      </select></label>}
      <button className={buttonClass}>Apply range</button>
    </form>
    <LedgerMetrics values={amount} />
    <LedgerCharts days={days} />
    <details className="space-y-3 rounded-xl border border-border p-4"><summary className="cursor-pointer font-semibold">Daily reporting data</summary>
      <div className="overflow-auto"><table className="w-full min-w-[680px] text-left text-sm tabular-nums">
        <thead><tr className="border-b border-border [&_th]:p-2"><th>Date</th><th>Bookings</th><th>Places</th><th>Admitted</th><th>Gross</th><th>Refunds</th><th>Net</th></tr></thead>
        <tbody>{days.map((row) => <tr key={row.day} className="border-b border-border [&_td]:p-2">
          <td>{row.day}</td><td>{row.confirmedBookings}</td><td>{row.places}</td><td>{row.admitted}</td>
          <td>{formatINR(row.gross)}</td><td>{formatINR(row.refunds)}</td><td>{formatINR(row.net)}</td>
        </tr>)}</tbody>
      </table></div>
    </details>
    <p className="text-xs text-muted-foreground">Confirmations are attributed to confirmation date, admissions to scan date, captures to verified capture date and completed refunds to refund completion date. Gross includes all verified INR captures, including surplus charges. Net is recorded captures less reconciled refunds. These are test financial records, not settlement or payout figures.</p>
  </>;
}
