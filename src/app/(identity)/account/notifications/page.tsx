import { CsrfField } from "@/components/csrf-field";
import Link from "next/link";
import { z } from "zod";
import { requireAccount } from "@/server/access";
import { database } from "@/server/db";
import { readNotification } from "@/app/admission-actions";
import { eventTime } from "@/lib/catalog";
import { Heading } from "../../fields";

export default async function Notifications({ searchParams }: { searchParams: Promise<{ after?: string }> }) {
  const user = await requireAccount();
  const cursor = z.uuid().safeParse((await searchParams).after).data;
  const rows = await database().notification.findMany({ where: { userId: user.id },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }], ...(cursor && { cursor: { id: cursor }, skip: 1 }), take: 26 });
  return <><Heading>Notifications</Heading><Link href="/account">Account</Link>
    {!rows.length && <p>No notifications yet.</p>}
    {rows.slice(0, 25).map((item) => <article key={item.id} className="space-y-2 border-t border-border py-3">
      <p className={item.readAt ? "" : "font-semibold"}>{item.message}</p><p className="text-sm text-muted-foreground">{eventTime(item.createdAt)}</p>
      <Link href={"/account/bookings/" + item.bookingId}>View booking</Link>
      {!item.readAt && <form action={readNotification}><CsrfField /><input type="hidden" name="id" value={item.id} /><button className="underline">Mark as read</button></form>}
    </article>)}
    {rows.length > 25 && <Link href={"?after=" + rows[24].id}>Next page</Link>}
  </>;
}
