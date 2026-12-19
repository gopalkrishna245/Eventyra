import Link from "next/link";
import { z } from "zod";
import { requireAdmin } from "@/server/access";
import { database } from "@/server/db";
import { eventTime } from "@/lib/catalog";
import { Heading, Field, buttonClass } from "../../fields";

export default async function Audit({ searchParams }: { searchParams: Promise<{ after?: string; q?: string }> }) {
  await requireAdmin();
  const { after, q } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const cursor = z.uuid().safeParse(after).data;
  const entries = await database().auditLog.findMany({ where: {
    ...(query && { action: { contains: query, mode: "insensitive" } }),
  }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], ...(cursor && { cursor: { id: cursor }, skip: 1 }), take: 51,
    include: { actor: { select: { name: true } } } });
  return <><Heading>Audit history</Heading>
    <form className="flex flex-wrap items-end gap-3"><Field label="Search action" name="q" defaultValue={query} maxLength={100} /><button className={buttonClass}>Search</button></form>
    {!entries.length && <p>No matching audit entries.</p>}
    <div className="overflow-x-auto"><table className="min-w-[700px] w-full text-left text-sm">
      <thead><tr className="border-b border-border [&_th]:p-2"><th>Time (IST)</th><th>Action</th><th>Actor</th><th>Target</th><th>Reason</th></tr></thead>
      <tbody>{entries.slice(0, 50).map((entry) => <tr key={entry.id} className="border-b border-border [&_td]:p-2">
        <td>{eventTime(entry.createdAt)}</td><td>{entry.action}</td><td>{entry.actor?.name ?? "System"}</td><td className="break-all text-xs">{entry.targetId}</td><td>{entry.reason}</td></tr>)}</tbody>
    </table></div>
    {entries.length > 50 && <Link href={"?" + new URLSearchParams({ q: query, after: entries[49].id })}>Next page</Link>}
  </>;
}
