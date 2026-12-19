import { z } from "zod";
import { attendeeLimit, termsVersion } from "./admission";
import { paidTermsVersion } from "./payment";

const guestSchema = z.object({ tierId: z.uuid(), name: z.string().trim().min(1).max(100) });
export const bookingSchema = z.object({
  eventId: z.uuid(), requestKey: z.uuid(), version: z.string().regex(/^\d{1,9}$/).transform(Number),
  terms: z.enum([termsVersion, paidTermsVersion]),
  expectedTotal: z.string().regex(/^\d{1,9}$/).transform(Number).optional(),
  guests: z.array(guestSchema).min(1).max(attendeeLimit),
});
