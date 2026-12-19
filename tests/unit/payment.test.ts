import { expect, it } from "vitest";
import { inventoryFilter, formatINR } from "../../src/lib/payment";
import { bookingSchema } from "../../src/lib/booking-schema";
import { tierFields } from "../../src/lib/catalog";

it("counts only confirmed and unexpired holds", () => {
  const now = new Date("2030-01-01T00:00:00Z");
  expect(inventoryFilter(now)).toEqual({ OR: [{ status: "CONFIRMED" }, { status: "HELD", expiresAt: { gt: now } }] });
});
it("validates paid tier prices without floating-point rounding", () => {
  const base = { name: "General", capacity: "10", saleStart: "2030-01-01T10:00", saleEnd: "2030-01-01T12:00" };
  expect(tierFields.parse({ ...base, pricePaise: "123.45" }).pricePaise).toBe(12345);
  expect(tierFields.safeParse({ ...base, pricePaise: "0.99" }).success).toBe(false);
  expect(tierFields.safeParse({ ...base, pricePaise: "123.456" }).success).toBe(false);
  expect(formatINR(12345)).toContain("123.45");
});
it("validates test paid terms and quote in integer paise", () => {
  const id = "ad880022-bd4e-4e8b-b68d-c2565b8d3001";
  expect(bookingSchema.parse({ eventId: id, requestKey: id, version: "0", terms: "test-paid-v1",
    expectedTotal: "15000", guests: [{ tierId: id, name: "Guest" }] }).expectedTotal).toBe(15000);
});
