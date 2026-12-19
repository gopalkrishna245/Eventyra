import { CsrfField } from "@/components/csrf-field";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/server/access";
import { database } from "@/server/db";
import { changeUserStatus } from "../../../actions";
import { Field, Heading, Notice, buttonClass } from "../../../fields";
import { eventTime } from "@/lib/catalog";

export default async function UserPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ status?: string }> }) {
  const admin = await requireAdmin();
  const id = z.uuid().safeParse((await params).id).data;
  if (!id) notFound();
  const user = await database().user.findUnique({ where: { id }, select: {
    id: true, name: true, email: true, role: true, status: true, verifiedAt: true, sessionVersion: true, createdAt: true,
    application: { select: { id: true, businessName: true, status: true } },
    bookings: { orderBy: { createdAt: "desc" }, take: 10, select: { id: true, reference: true, status: true, event: { select: { title: true } } } },
  } });
  if (!user) notFound();
  return <><Link href="/admin/users">All users</Link><Heading>{user.name}</Heading><Notice status={(await searchParams).status} />
    <p>{user.email} · {user.role.toLowerCase()} · {user.status.toLowerCase()}</p><p>Joined {eventTime(user.createdAt)} · {user.verifiedAt ? "Email verified" : "Unverified email"}</p>
    {user.application && <Link href={"/admin/organizers/" + user.application.id}>{user.application.businessName} · {user.application.status}</Link>}
    {user.id !== admin.id && <form action={changeUserStatus} className="grid gap-3"><CsrfField />
      <input type="hidden" name="id" value={id} /><input type="hidden" name="version" value={user.sessionVersion} />
      <Field label="Status change reason" name="reason" required minLength={3} maxLength={500} />
      <button className={buttonClass} name="status" value={user.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE"}>{user.status === "ACTIVE" ? "Suspend" : "Restore"}</button>
    </form>}
    <h2 className="font-semibold">Recent bookings</h2>
    {!user.bookings.length && <p>No bookings.</p>}
    {user.bookings.map((booking) => <p key={booking.id}><Link href={"/admin/bookings/" + booking.id}>{booking.event.title} · {booking.status}</Link></p>)}
  </>;
}
