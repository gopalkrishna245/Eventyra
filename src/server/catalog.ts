import "server-only";
import { z } from "zod";
import { database } from "./db";
import { dateBoundary, paise } from "@/lib/catalog";
import type { Prisma } from "@/generated/prisma/client";

export const visibleEvent = {
  status: "PUBLISHED",
  category: { archivedAt: null },
  organizer: { status: "APPROVED", user: { role: "ORGANIZER", status: "ACTIVE" } },
} satisfies Prisma.EventWhereInput;

export const cardFields = {
  id: true, slug: true, title: true, city: true, venue: true, startsAt: true,
  category: { select: { name: true } }, banner: { select: { id: true, alt: true } },
  tiers: { select: { pricePaise: true }, orderBy: { pricePaise: "asc" }, take: 1 },
} satisfies Prisma.EventSelect;

const text = (value: unknown) => typeof value === "string" ? value.trim().slice(0, 100) : "";

export async function discover(query: Record<string, unknown>, pageSize = 12) {
  const q = text(query.q);
  const city = text(query.city);
  const category = text(query.category);
  const from = dateBoundary(text(query.from));
  const through = dateBoundary(text(query.through));
  const min = paise(text(query.min));
  const max = paise(text(query.max));
  const cursor = z.uuid().safeParse(query.after).data;
  const now = new Date();
  const floor = from && from > now ? from : now;
  const rows = await database().event.findMany({
    where: {
      ...visibleEvent,
      category: { ...visibleEvent.category, ...(category && { slug: category }) },
      city: city ? { equals: city, mode: "insensitive" } : undefined,
      startsAt: { gte: floor, ...(through && { lt: new Date(through.getTime() + 86_400_000) }) },
      ...(q && { OR: ["title", "venue", "city"].map((key) => ({ [key]: { contains: q, mode: "insensitive" } })) }),
      ...(min !== undefined || max !== undefined ? { tiers: { some: { pricePaise: { gte: min, lte: max } } } } : {}),
    },
    select: {
      ...cardFields,
      tiers: { ...cardFields.tiers, where: { pricePaise: { gte: min, lte: max } } },
    },
    orderBy: [{ startsAt: "asc" }, { id: "asc" }],
    ...(cursor && { cursor: { id: cursor }, skip: 1 }),
    take: pageSize + 1,
  });
  return { events: rows.slice(0, pageSize), next: rows.length > pageSize ? rows[pageSize - 1].id : undefined };
}

export function categories() {
  return database().eventCategory.findMany({ where: { archivedAt: null }, orderBy: { name: "asc" } });
}
