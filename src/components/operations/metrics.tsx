import { formatINR } from "@/lib/payment";
import type { LedgerDay } from "@/server/analytics";

export function Metrics({ items }: { items: { label: string; value: string | number; detail?: string }[] }) {
  return <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
    {items.map((item) => <div key={item.label} className="min-w-0 space-y-2 rounded-xl border border-border bg-background p-4">
      <dt className="text-sm font-medium text-muted-foreground">{item.label}</dt>
      <dd className="break-words text-2xl font-semibold tabular-nums sm:text-3xl">{item.value}</dd>
      {item.detail && <dd className="text-xs text-muted-foreground">{item.detail}</dd>}
    </div>)}
  </dl>;
}

export function LedgerMetrics({ values }: { values: Omit<LedgerDay, "day"> }) {
  return <Metrics items={[
    { label: "Confirmed bookings", value: values.confirmedBookings }, { label: "Confirmed places", value: values.places },
    { label: "Admissions", value: values.admitted }, { label: "Gross TEST captures", value: formatINR(values.gross) },
    { label: "Completed TEST refunds", value: formatINR(values.refunds) }, { label: "Net recorded TEST collections", value: formatINR(values.net) },
  ]} />;
}
