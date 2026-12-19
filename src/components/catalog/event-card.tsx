import Link from "next/link";
import { ArrowUpRight, CalendarDays, MapPin, Ticket } from "lucide-react";
import { eventTime } from "@/lib/catalog";

type CardEvent = {
  id: string; slug: string; title: string; city: string; venue: string; startsAt: Date;
  category: { name: string }; banner: { id: string; alt: string } | null; tiers: { pricePaise: number }[];
};

export function EventBanner({ banner, hero = false }: { banner: CardEvent["banner"]; hero?: boolean }) {
  return <div className={`relative overflow-hidden bg-indigo-950 ${hero ? "aspect-[2/1]" : "aspect-video"}`}>
    {banner ? (
      // eslint-disable-next-line @next/next/no-img-element -- Authorization and private caching stay on the same-origin image route.
      <img alt={banner.alt} src={`/api/catalog/banner/${banner.id}`} loading={hero ? "eager" : "lazy"} className="size-full object-cover" />
    ) : <div className="grid size-full place-items-center bg-linear-to-br from-[#17153f] via-[#442490] to-[#7a46e8]">
      <Ticket aria-hidden className="size-14 -rotate-12 text-white/80" />
    </div>}
  </div>;
}

export function EventCard({ event }: { event: CardEvent }) {
  const price = event.tiers[0]?.pricePaise;
  return <article className="overflow-hidden rounded-2xl border border-border bg-card">
    <Link className="group block focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary" href={`/events/${event.slug}`}>
      <EventBanner banner={event.banner} />
      <div className="space-y-3 p-5">
        <p className="text-sm font-medium text-primary">{event.category.name}</p>
        <h2 className="flex items-start justify-between gap-2 text-xl font-semibold">
          {event.title}<ArrowUpRight aria-hidden className="mt-1 size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
        </h2>
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><CalendarDays aria-hidden className="size-4" />{eventTime(event.startsAt)}</p>
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><MapPin aria-hidden className="size-4" />{event.venue}, {event.city}</p>
        {price !== undefined && <p className="font-semibold">{price === 0 ? "Free" : new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(price / 100)}</p>}
      </div>
    </Link>
  </article>;
}
