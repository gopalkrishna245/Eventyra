"use client";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatINR } from "@/lib/payment";
import type { LedgerDay } from "@/server/analytics";

const tooltipStyle = { background: "var(--card)", border: "1px solid var(--border)", color: "var(--foreground)", borderRadius: 12 };
export function LedgerCharts({ days }: { days: LedgerDay[] }) {
  return <div className="grid min-w-0 gap-5 xl:grid-cols-2">
    <section className="min-w-0 space-y-3 rounded-xl border border-border p-4">
      <h2 className="font-semibold">Bookings and admissions</h2>
      <div className="h-64 w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <BarChart data={days} accessibilityLayer margin={{ left: 0, right: 4 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="day" tickFormatter={(day: string) => day.slice(5)} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} minTickGap={12} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} width={40} />
            <Tooltip contentStyle={tooltipStyle} /><Legend />
            <Bar dataKey="places" name="Places confirmed" fill="var(--chart-places)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
            <Bar dataKey="admitted" name="Admitted" fill="var(--chart-admissions)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
    <section className="min-w-0 space-y-3 rounded-xl border border-border p-4">
      <h2 className="font-semibold">TEST collections and refunds</h2>
      <div className="h-64 w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <LineChart data={days} accessibilityLayer margin={{ left: 4, right: 8 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="day" tickFormatter={(day: string) => day.slice(5)} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} minTickGap={12} />
            <YAxis tickFormatter={(value: number) => "₹" + value / 100} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} width={66} />
            <Tooltip contentStyle={tooltipStyle} formatter={(value) => formatINR(Number(value))} /><Legend />
            <Line type="monotone" dataKey="gross" name="Gross" stroke="var(--chart-places)" strokeWidth={2} dot={false} isAnimationActive={false} />
            <Line type="monotone" dataKey="refunds" name="Refunds" stroke="var(--chart-refunds)" strokeWidth={2} dot={false} isAnimationActive={false} />
            <Line type="monotone" dataKey="net" name="Net" stroke="var(--chart-admissions)" strokeWidth={2} dot={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  </div>;
}
