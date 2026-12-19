import { CsrfField } from "@/components/csrf-field";
import Link from "next/link";
import { z } from "zod";
import { requireAdmin } from "@/server/access";
import { database } from "@/server/db";
import { changeUserStatus } from "../../actions";
import { buttonClass, Field, Heading, Notice, type IdentityPage } from "../../fields";

export default async function Page({ searchParams }: IdentityPage) {
  const actor = await requireAdmin();
  const { status, q, after } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 254) : "";
  const cursor = z.uuid().safeParse(after).data;
  const users = await database().user.findMany({
    where: { email: { contains: query, mode: "insensitive" }, ...(cursor && { id: { gt: cursor } }) },
    orderBy: { id: "asc" }, take: 26,
    select: { id: true, name: true, email: true, role: true, status: true, sessionVersion: true },
  });
  return <><Heading>User management</Heading><Notice status={status} />
    <form className="flex flex-wrap items-end gap-3"><Field label="Search by email" name="q" defaultValue={query} maxLength={254} />
      <button className={buttonClass}>Search</button></form>
    {users.slice(0, 25).map((user) => <section key={user.id} className="grid gap-3 border-t border-border py-4">
      <h2 className="font-semibold"><Link href={"/admin/users/" + user.id}>{user.email}</Link></h2>
      <p>{user.name} · {user.role.toLowerCase()} · {user.status.toLowerCase()}</p>
      {user.id !== actor.id && <form action={changeUserStatus} className="grid gap-3"><CsrfField />
        <input type="hidden" name="id" value={user.id} />
        <input type="hidden" name="version" value={user.sessionVersion} />
        <Field label="Status change reason" name="reason" required minLength={3} maxLength={500} />
        <button className={buttonClass} name="status" value={user.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE"}>
          {user.status === "ACTIVE" ? "Suspend" : "Restore"}
        </button>
      </form>}
    </section>)}
    {!users.length && <p>No users found.</p>}
    {users.length > 25 && <p><Link href={"/admin/users?" + new URLSearchParams({ q: query, after: users[24].id })}>Next page</Link></p>}
    <Link href="/admin">Back to administration</Link></>;
}
