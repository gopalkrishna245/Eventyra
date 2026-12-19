import { expect, it } from "vitest";
import { admissionOpen, canCancel, termsVersion } from "../../src/lib/admission";
import { bookingSchema } from "../../src/lib/booking-schema";

it("only admits during the one-hour pre-event window through the end", () => {
  const start = new Date("2030-01-01T10:00:00Z");
  const end = new Date("2030-01-01T11:00:00Z");
  expect(admissionOpen(new Date("2030-01-01T08:59:59Z"), start, end)).toBe(false);
  expect(admissionOpen(new Date("2030-01-01T09:00:00Z"), start, end)).toBe(true);
  expect(admissionOpen(end, start, end)).toBe(false);
  expect(canCancel(start, start, false)).toBe(false);
  expect(canCancel(new Date("2030-01-01T09:00:00Z"), start, true)).toBe(false);
});

it("requires current terms and one to six named guests", () => {
  const id = "ad880022-bd4e-4e8b-b68d-c2565b8d3001";
  const fields = { eventId: id, requestKey: id, version: "0", terms: termsVersion,
    guests: Array.from({ length: 7 }, () => ({ tierId: id, name: "Guest" })) };
  expect(bookingSchema.safeParse(fields).success).toBe(false);
  expect(bookingSchema.safeParse({ ...fields, guests: fields.guests.slice(0, 6) }).success).toBe(true);
  expect(bookingSchema.safeParse({ ...fields, terms: "old", guests: fields.guests.slice(0, 1) }).success).toBe(false);
});
