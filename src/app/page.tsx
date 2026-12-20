import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import { connection } from "next/server";
import { EventCard } from "@/components/catalog/event-card";
import { categories, discover } from "@/server/catalog";
import { SiteFooter, SiteHeader } from "@/components/catalog/site-chrome";

export default async function Home() {
  await connection();
  const [results, options] = process.env.DATABASE_URL
    ? await Promise.all([discover({}, 6), categories()])
    : [{ events: [] }, []];
  return <>
    <link rel="preload" as="image" href="/images/eventora-courtyard-mobile.webp" media="(max-width: 639px)" />
    <link rel="preload" as="image" href="/images/eventora-courtyard.webp" media="(min-width: 640px)" />
    <SiteHeader />
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl space-y-10 px-5 py-6 sm:space-y-14 sm:py-10">
      <section className="grid overflow-hidden rounded-2xl border border-border bg-card md:grid-cols-[1fr_1.04fr]">
        <div className="flex min-w-0 flex-col justify-center gap-6 px-6 py-9 sm:px-10 sm:py-14 lg:px-12 lg:py-16">
          <div className="space-y-4">
            <h1 className="editorial-heading max-w-md text-[2.65rem] leading-[1.02] sm:text-[3.55rem] lg:text-[4rem]">Find your next event</h1>
            <p className="max-w-sm text-base leading-relaxed text-muted-foreground">Explore live music, workshops, festivals and more across India.</p>
          </div>
          <form action="/explore" className="flex min-w-0 flex-wrap items-center gap-2 rounded-lg border border-control-border bg-background p-1.5">
            <label className="flex min-w-0 flex-[1_1_10rem] items-center gap-2 px-2"><Search aria-hidden className="size-5 shrink-0 text-primary" strokeWidth={1.8} />
              <span className="sr-only">Search events</span>
              <input name="q" maxLength={100} placeholder="Event, venue or city" className="min-h-11 min-w-0 flex-1 rounded px-1 text-sm focus-visible:outline-2 focus-visible:outline-primary" />
            </label>
            <button className="min-h-11 min-w-20 flex-auto rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover sm:flex-none">Search</button>
          </form>
          <Link href="/host" className="inline-flex w-fit items-center gap-2 font-semibold text-primary underline-offset-4 hover:underline">Create your event <ArrowRight aria-hidden className="size-4" /></Link>
        </div>
        <div aria-hidden className="catalog-hero min-h-52 bg-cover sm:min-h-72 md:min-h-full" />
      </section>
      {options.length > 0 && <section aria-labelledby="categories" className="space-y-4">
        <h2 className="editorial-heading text-3xl" id="categories">Browse by category</h2>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">{options.map(({ slug, name }) => <li key={slug}>
          <Link className="flex min-h-14 items-center justify-between gap-2 rounded-lg border border-border bg-card px-4 py-3 text-sm font-medium hover:border-primary hover:text-primary"
            href={`/explore?category=${slug}`}>{name}<ArrowRight aria-hidden className="size-4 shrink-0 text-muted-foreground" /></Link></li>)}</ul>
      </section>}
      <section className="space-y-5" aria-labelledby="upcoming">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="upcoming" className="editorial-heading text-3xl">Upcoming events</h2>
          <Link href="/explore" className="flex items-center gap-2 font-semibold text-primary">Explore all <ArrowRight aria-hidden className="size-4" /></Link>
        </div>
        {results.events.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {results.events.slice(0, 6).map((event) => <EventCard key={event.id} event={event} />)}
        </div> : <p className="rounded-lg border border-border bg-card px-5 py-8 text-muted-foreground">There are no upcoming events to show yet.</p>}
      </section>
    </main>
    <SiteFooter />
  </>;
}
