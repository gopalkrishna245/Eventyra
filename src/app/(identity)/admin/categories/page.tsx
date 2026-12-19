import { CsrfField } from "@/components/csrf-field";
import Link from "next/link";
import { z } from "zod";
import { requireAdmin } from "@/server/access";
import { database } from "@/server/db";
import { manageCategory } from "@/app/operations-actions";
import { Heading, Notice, Field, buttonClass } from "../../fields";

export default async function Categories({ searchParams }: { searchParams: Promise<{ status?: string; after?: string }> }) {
  await requireAdmin();
  const { status, after } = await searchParams;
  const cursor = z.uuid().safeParse(after).data;
  const categories = await database().eventCategory.findMany({ where: { ...(cursor && { id: { gt: cursor } }) },
    orderBy: { id: "asc" }, take: 26, include: { _count: { select: { events: true } } } });
  return <><Heading>Categories</Heading><Notice status={status} />
    <form action={manageCategory} className="grid gap-3 rounded-xl border border-border bg-background p-4"><CsrfField />
      <h2 className="font-semibold">Add category</h2>
      <Field label="New category name" name="name" required minLength={2} maxLength={80} />
      <Field label="Creation reason" name="reason" required minLength={3} maxLength={500} />
      <button className={buttonClass} name="mode" value="create">Create category</button>
    </form>
    <p className="text-sm text-muted-foreground">Categories with active or upcoming reviewed listings cannot be archived until those listings end or are withdrawn.</p>
    {categories.slice(0, 25).map((category) => <section key={category.id} className="space-y-3 border-t border-border pt-4">
      <h2 className="font-semibold">{category.name}</h2>
      <p className="text-sm">{category.archivedAt ? "Archived" : "Active"} · {category._count.events} events · {category.slug}</p>
      <form action={manageCategory} className="grid gap-3"><CsrfField />
        <input type="hidden" name="id" value={category.id} /><input type="hidden" name="version" value={category.version} />
        <Field label="Category name" name="name" defaultValue={category.name} required minLength={2} maxLength={80} />
        <Field label="Change reason" name="reason" required minLength={3} maxLength={500} />
        <div className="flex flex-wrap gap-2"><button className={buttonClass} name="mode" value="rename">Rename</button>
          <button className="rounded-lg border border-border px-4 py-3 font-semibold" name="mode" value={category.archivedAt ? "restore" : "archive"}>{category.archivedAt ? "Restore" : "Archive"}</button></div>
      </form>
    </section>)}
    {categories.length > 25 && <Link href={"?after=" + categories[24].id}>Next page</Link>}
  </>;
}
