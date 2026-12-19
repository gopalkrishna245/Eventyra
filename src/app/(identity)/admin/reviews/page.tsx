import { CsrfField } from "@/components/csrf-field";
import Link from "next/link";
import { z } from "zod";
import { requireAdmin } from "@/server/access";
import { database } from "@/server/db";
import { moderateReview } from "@/app/operations-actions";
import { Heading, Notice, Field, buttonClass, inputClass } from "../../fields";

export default async function Reviews({ searchParams }: { searchParams: Promise<{ status?: string; after?: string; filter?: string }> }) {
  await requireAdmin();
  const { status, after, filter } = await searchParams;
  const selected = z.enum(["PENDING", "PUBLISHED", "HIDDEN", "ALL"]).safeParse(filter).data ?? "PENDING";
  const cursor = z.uuid().safeParse(after).data;
  const rows = await database().review.findMany({ where: {
    ...(selected !== "ALL" && { status: selected }), ...(cursor && { id: { gt: cursor } }),
  }, orderBy: { id: "asc" }, take: 26, include: { event: { select: { title: true } }, user: { select: { email: true } } } });
  return <><Heading>Review moderation</Heading><Notice status={status} />
    <form className="flex flex-wrap items-end gap-3"><label className="grid gap-2 text-sm font-medium">Review status
      <select className={inputClass} name="filter" defaultValue={selected}>
        <option value="PENDING">Pending</option><option value="PUBLISHED">Published</option><option value="HIDDEN">Hidden</option><option value="ALL">All</option>
      </select></label><button className={buttonClass}>Filter</button></form>
    {!rows.length && <p>No reviews match this filter.</p>}
    {rows.slice(0, 25).map((review) => <article key={review.id} className="space-y-3 border-t border-border pt-4">
      <h2 className="font-semibold">{review.event.title} · {review.rating}/5</h2>
      <p className="text-sm">{review.user.email} · {review.status.toLowerCase()}</p>
      <p className="whitespace-pre-wrap break-words">{review.body}</p>
      {review.reason && <p className="text-sm">Last decision: {review.reason}</p>}
      <form action={moderateReview} className="grid gap-3"><CsrfField />
        <input type="hidden" name="id" value={review.id} /><input type="hidden" name="version" value={review.version} />
        <Field label="Moderation reason" name="reason" required minLength={3} maxLength={500} />
        <div className="flex flex-wrap gap-2">
          {review.status !== "PUBLISHED" && <button name="status" value="PUBLISHED" className={buttonClass}>Publish review</button>}
          {review.status !== "HIDDEN" && <button name="status" value="HIDDEN" className={buttonClass}>Hide review</button>}
        </div>
      </form>
    </article>)}
    {rows.length > 25 && <Link href={"?" + new URLSearchParams({ filter: selected, after: rows[24].id })}>Next page</Link>}
  </>;
}
