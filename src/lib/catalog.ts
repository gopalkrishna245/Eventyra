import { z } from "zod";

export const zone = "Asia/Kolkata";
export const editable = ["DRAFT", "REJECTED"] as const;
export const isEditable = (status: string) => editable.some((value) => value === status);

const localDateTime = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
  .transform((value, ctx) => {
    const date = new Date(value + ":00+05:30");
    const local = new Date(date.getTime() + 330 * 60_000);
    if (!Number.isFinite(local.getTime()) || local.toISOString().slice(0, 16) !== value) {
      ctx.addIssue({ code: "custom", message: "Enter a valid date and time." });
      return z.NEVER;
    }
    return date;
  });

const integer = (max: number) => z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(max));
const short = z.string().trim().min(2).max(100);

export const tierFields = z.object({
  name: short, capacity: integer(10_000), saleStart: localDateTime, saleEnd: localDateTime,
  pricePaise: z.string().optional().transform((value, ctx) => {
    const price = value === undefined ? 0 : paise(value);
    if (price === undefined || price > 10_000_000 || (price !== 0 && price < 100)) {
      ctx.addIssue({ code: "custom", message: "Enter ₹0 or a price from ₹1 to ₹100,000." });
      return z.NEVER;
    }
    return price;
  }),
});

export const eventFields = z.object({
  title: short, categoryId: z.uuid(), description: z.string().trim().min(10).max(4000),
  schedule: z.string().trim().min(3).max(2000),
  venue: short, address: z.string().trim().min(4).max(300), city: short,
  startsAt: localDateTime, endsAt: localDateTime, capacity: integer(10_000),
  tiers: z.array(tierFields).min(1).max(10),
}).superRefine((event, ctx) => {
  const invalid = event.endsAt <= event.startsAt ||
    event.tiers.reduce((total, tier) => total + tier.capacity, 0) > event.capacity ||
    new Set(event.tiers.map((tier) => tier.name.toLowerCase())).size !== event.tiers.length ||
    event.tiers.some((tier) => tier.saleEnd <= tier.saleStart || tier.saleEnd > event.startsAt);
  if (invalid) ctx.addIssue({ code: "custom", message: "Check event dates, tier names, sale windows and total capacity." });
});

export function localInput(date: Date) {
  return new Date(date.getTime() + 330 * 60_000).toISOString().slice(0, 16);
}

export function eventTime(date: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium", timeStyle: "short", timeZone: zone,
  }).format(date) + " IST";
}

export function dateBoundary(value: string | undefined) {
  if (!value) return undefined;
  const result = localDateTime.safeParse(value + "T00:00");
  return result.data;
}

export function paise(value: string | undefined) {
  if (!value || !/^\d{1,7}(\.\d{1,2})?$/.test(value)) return undefined;
  const [rupees, fraction = ""] = value.split(".");
  return Number(rupees) * 100 + Number(fraction.padEnd(2, "0"));
}
