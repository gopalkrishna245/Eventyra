import Link from "next/link";
import { ArrowRight, Search, Ticket } from "lucide-react";
import { connection } from "next/server";
import { EventCard } from "@/components/catalog/event-card";
import { categories, discover } from "@/server/catalog";

export default async function Home() {
  await connection();
  const [results, options] = process.env.DATABASE_URL
    ? await Promise.all([discover({}, 6), categories()])
    : [{ events: [] }, []];
  return <>
    <link rel="preload" as="image" href="/images/eventora-courtyard-mobile.webp" media="(max-width: 639px)" />
    <link rel="preload" as="image" href="/images/eventora-courtyard.webp" media="(min-width: 640px)" />
    <a href="#main-content" tabIndex={0} className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-card focus:p-3">Skip to content</a>
    <header className="border-b border-border bg-card">
      <nav aria-label="Main" className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-3 px-5 py-4 sm:gap-x-8">
        <Link href="/" className="mr-auto flex items-center gap-2 text-lg font-bold"><Ticket aria-hidden className="size-5 text-primary" />Eventyra</Link>
        <Link href="/explore">Explore</Link><Link href="/about">About</Link>
        <Link href="/contact">Contact</Link><Link href="/account" className="font-semibold text-primary">Account</Link>
      </nav>
    </header>
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl space-y-10 px-5 py-6 sm:space-y-14 sm:py-10">
      <section className="relative isolate overflow-hidden rounded-3xl bg-[#161231] text-white">
        <div aria-hidden className="catalog-hero absolute inset-0 -z-10 bg-cover bg-center" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-linear-to-r from-[#161231] via-[#161231]/85 to-[#161231]/30" />
        <div className="max-w-xl space-y-5 px-6 py-12 sm:px-12 sm:py-20">
          <h1 className="text-4xl leading-[1.05] font-bold tracking-tight sm:text-6xl">Find your next event</h1>
          <p className="max-w-sm text-base text-violet-100">Explore live music, workshops, festivals and more across India.</p>
          <form action="/explore" className="flex flex-wrap items-center gap-2 rounded-xl bg-white p-2 text-slate-950">
            <label className="flex min-w-0 flex-1 items-center gap-2 px-2"><Search aria-hidden className="size-5 shrink-0 text-violet-700" />
              <span className="sr-only">Search events</span>
              <input name="q" maxLength={100} placeholder="Event, venue or city" className="min-w-0 flex-1 rounded p-2 focus-visible:outline-2 focus-visible:outline-violet-700" />
            </label>
            <button className="rounded-lg bg-[#6033ce] px-4 py-2.5 font-semibold text-white">Search</button>
          </form>
        </div>
      </section>
      {options.length > 0 && <section aria-labelledby="categories" className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight" id="categories">Browse by category</h2>
        <ul className="flex flex-wrap gap-2">{options.map(({ slug, name }) => <li key={slug}>
          <Link className="block rounded-full border border-border bg-card px-4 py-2 text-sm font-medium hover:text-primary"
            href={`/explore?category=${slug}`}>{name}</Link></li>)}</ul>
      </section>}
      <section className="space-y-5" aria-labelledby="upcoming">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="upcoming" className="text-2xl font-semibold tracking-tight">Upcoming events</h2>
          <Link href="/explore" className="flex items-center gap-2 font-semibold text-primary">Explore all <ArrowRight aria-hidden className="size-4" /></Link>
        </div>
        {results.events.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {results.events.slice(0, 6).map((event) => <EventCard key={event.id} event={event} />)}
        </div> : <p className="rounded-xl border border-border bg-card p-6 text-muted-foreground">There are no upcoming events to show yet.</p>}
      </section>
    </main>
    <footer className="mx-auto flex max-w-6xl flex-wrap gap-4 border-t border-border px-5 py-5 text-sm text-muted-foreground">
      <Link href="/terms">Terms</Link><Link href="/privacy">Privacy</Link><Link href="/contact">Support</Link>
    </footer>
  </>;
}
