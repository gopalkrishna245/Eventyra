import { requireAdmin } from "@/server/access";
import { reportRange } from "@/lib/reporting";
import { ledger } from "@/server/analytics";
import { AnalyticsView } from "@/components/operations/analytics-view";

export default async function Analytics({ searchParams }: { searchParams: Promise<{ from?: string; through?: string }> }) {
  await requireAdmin();
  const query = await searchParams;
  const range = reportRange(query.from, query.through);
  return <AnalyticsView days={await ledger(range)} range={range} />;
}
