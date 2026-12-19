import { CsrfField } from "@/components/csrf-field";
import Link from "next/link";
import { z } from "zod";
import { requireAccount } from "@/server/access";
import { database } from "@/server/db";
import { cardFields, visibleEvent } from "@/server/catalog";
import { EventCard } from "@/components/catalog/event-card";
import { saveWishlist } from "@/app/operations-actions";
import { Heading, Notice } from "../../fields";

export default async function Wishlist({ searchParams }: { searchParams: Promise<{ after?: string; status?: string }> }) {
  const user = await requireAccount();
  const { after, status } = await searchParams;
  const cursor = z.uuid().safeParse(after).data;
  const rows = await database().wishlist.findMany({ where: { userId: user.id, ...(cursor && { id: { gt: cursor } }) },
    select: { id: true, eventId: true }, orderBy: { id: "asc" }, take: 25 });
  const visible = await database().event.findMany({ where: { ...visibleEvent, id: { in: rows.slice(0, 24).map((row) => row.eventId) } }, select: cardFields });
  return <><Heading>Wishlist</Heading><Notice status={status} />
    {!rows.length && <p>No saved events yet. <Link href="/explore">Find events to save</Link>.</p>}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{rows.slice(0, 24).map((row) => {
      const event = visible.find((item) => item.id === row.eventId);
      return <div key={row.id} className="space-y-2">
        {event ? <EventCard event={event} /> : <p className="rounded-xl border border-border p-5">This saved event is unavailable.</p>}
        <form action={saveWishlist}><CsrfField /><input name="id" type="hidden" value={row.eventId} /><input name="action" type="hidden" value="remove" /><input name="from" type="hidden" value="wishlist" />
          <button className="rounded-lg border border-border px-3 py-2 text-sm">Remove from wishlist</button></form>
      </div>;
    })}</div>
    {rows.length > 24 && <Link href={"?after=" + rows[23].id}>Next page</Link>}
  </>;
}
