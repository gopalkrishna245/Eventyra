import { describe, expect, it } from "vitest";
import { dateBoundary, eventFields, localInput, paise } from "../../src/lib/catalog";

const tier = { name: "General", capacity: "10", saleStart: "2030-03-01T10:00", saleEnd: "2030-04-01T00:00" };
const event = {
  title: "Live Music", categoryId: "ad880022-bd4e-4e8b-b68d-c2565b8d3001",
  description: "A night of live music", schedule: "Doors at midnight",
  venue: "Music Hall", address: "10 Hill Road", city: "Pune",
  startsAt: "2030-04-01T00:15", endsAt: "2030-04-01T02:00", capacity: "10", tiers: [tier],
};

describe("catalog input", () => {
  it("normalizes local dates across the UTC date boundary", () => {
    const parsed = eventFields.parse(event);
    expect(parsed.startsAt.toISOString()).toBe("2030-03-31T18:45:00.000Z");
    expect(localInput(parsed.startsAt)).toBe(event.startsAt);
    expect(dateBoundary("2030-04-01")?.toISOString()).toBe("2030-03-31T18:30:00.000Z");
    expect(dateBoundary("2030-02-29")).toBeUndefined();
  });

  it("rejects tiers beyond venue capacity and duplicate names", () => {
    expect(eventFields.safeParse({ ...event, tiers: [{ ...tier, capacity: "11" }] }).success).toBe(false);
    expect(eventFields.safeParse({ ...event, capacity: "20", tiers: [tier, { ...tier, name: "GENERAL" }] }).success).toBe(false);
  });

  it("rejects inverted windows and sales closing after doors open", () => {
    expect(eventFields.safeParse({ ...event, endsAt: "2030-03-31T23:00" }).success).toBe(false);
    expect(eventFields.safeParse({ ...event, tiers: [{ ...tier, saleEnd: "2030-04-01T01:00" }] }).success).toBe(false);
  });

  it("converts price filters without rounding", () => {
    expect(paise("0")).toBe(0);
    expect(paise("149.09")).toBe(14909);
    expect(paise("9.999")).toBeUndefined();
  });
});
