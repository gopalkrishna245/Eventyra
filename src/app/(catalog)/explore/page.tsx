import Link from "next/link";
import { categories, discover } from "@/server/catalog";
import { EventCard } from "@/components/catalog/event-card";
import { Field, buttonClass, inputClass } from "@/app/(identity)/fields";

type Query = Record<string, string | undefined>;

export default async function Explore({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams;
  const value = (key: string) => typeof query[key] === "string" ? query[key] : undefined;
  const [result, options] = await Promise.all([discover(query), categories()]);
  const next = new URLSearchParams();
  for (const key of ["q", "city", "category", "from", "through", "min", "max"]) {
    const field = value(key);
    if (field) next.set(key, field);
  }
  if (result.next) next.set("after", result.next);
  return <>
    <div className="space-y-2"><h1 className="text-4xl font-bold tracking-tight">Explore events</h1>
      <p className="text-muted-foreground">Find upcoming events by city, date and category.</p></div>
    <form className="grid gap-4 rounded-2xl border border-border bg-card p-5 sm:grid-cols-2 lg:grid-cols-4">
      <Field label="Search events" name="q" defaultValue={value("q")} maxLength={100} placeholder="Event, venue or city" />
      <Field label="City" name="city" defaultValue={value("city")} maxLength={100} />
      <label className="grid gap-1.5 text-sm font-medium">Category
        <select name="category" defaultValue={value("category") ?? ""} className={inputClass}>
          <option value="">All categories</option>{options.map((item) => <option key={item.id} value={item.slug}>{item.name}</option>)}
        </select>
      </label>
      <Field label="From date (IST)" name="from" type="date" defaultValue={value("from")} />
      <Field label="Through date (IST)" name="through" type="date" defaultValue={value("through")} />
      <Field label="Minimum price (₹)" name="min" type="number" min="0" step="0.01" defaultValue={value("min")} />
      <Field label="Maximum price (₹)" name="max" type="number" min="0" step="0.01" defaultValue={value("max")} />
      <div className="flex flex-wrap items-end gap-3"><button className={buttonClass}>Apply filters</button>
        <Link href="/explore" className="py-3 text-sm underline">Clear</Link></div>
    </form>
    {query.status === "limited" && <p role="status">Too many reports. Try again in an hour.</p>}
    {result.events.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {result.events.map((event) => <EventCard key={event.id} event={event} />)}
    </div> : <p className="rounded-2xl border border-border bg-card p-6" role="status">No upcoming events match these filters.</p>}
    {result.next && <Link className="font-semibold text-primary underline" href={`/explore?${next}`}>Next page</Link>}
  </>;
}
