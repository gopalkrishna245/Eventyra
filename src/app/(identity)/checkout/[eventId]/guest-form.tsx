"use client";

import { useState } from "react";
import { Field, buttonClass, inputClass } from "../../fields";
import { attendeeLimit, termsVersion } from "@/lib/admission";
import { bookFree } from "@/app/admission-actions";
import { formatINR, paidTermsVersion } from "@/lib/payment";

export function GuestForm({ eventId, requestKey, version, tiers, csrf }: {
  eventId: string; requestKey: string; version: number; csrf: string; tiers: { id: string; name: string; remaining: number; pricePaise: number }[];
}) {
  const [guests, setGuests] = useState([{ key: "first", tierId: tiers[0].id }]);
  const total = guests.reduce((sum, guest) => sum + (tiers.find((tier) => tier.id === guest.tierId)?.pricePaise ?? 0), 0);
  return <form action={bookFree} className="grid gap-5">
    <input type="hidden" name="_csrf" value={csrf} />
    <input type="hidden" name="eventId" value={eventId} />
    <input type="hidden" name="requestKey" value={requestKey} />
    <input type="hidden" name="version" value={version} />
    <input type="hidden" name="expectedTotal" value={total} />
    {guests.map(({ key, tierId }, index) => <fieldset key={key} className="grid gap-3 rounded-xl border border-border p-4">
      <legend className="px-2 font-semibold">Attendee {index + 1}</legend>
      <Field label="Attendee name" name="guestName" required maxLength={100} />
      <label className="grid gap-2 text-sm">Ticket type<select className={inputClass} name="tierId" required value={tierId}
        onChange={(e) => setGuests((rows) => rows.map((row) => row.key === key ? { ...row, tierId: e.target.value } : row))}>
        {tiers.map((tier) => <option key={tier.id} value={tier.id}>{tier.name} · {formatINR(tier.pricePaise)} · {tier.remaining} available</option>)}
      </select></label>
      {guests.length > 1 && <button type="button" className="w-fit underline" onClick={() => setGuests((rows) => rows.filter((row) => row.key !== key))}>Remove attendee {index + 1}</button>}
    </fieldset>)}
    {guests.length < attendeeLimit && <button type="button" className="w-fit rounded-lg border border-border px-3 py-2"
      onClick={() => setGuests((rows) => [...rows, { key: crypto.randomUUID(), tierId: tiers[0].id }])}>Add attendee</button>}
    <div className="rounded-xl bg-background p-4">
      <p className="text-xl font-semibold">Total {formatINR(total)}</p>
      <p className="text-sm text-muted-foreground">{guests.length} named {guests.length === 1 ? "guest" : "guests"}</p>
    </div>
    <label className="flex items-start gap-3 text-sm">
      <input key={total > 0 ? "paid" : "free"} type="checkbox" required name="terms" value={total > 0 ? paidTermsVersion : termsVersion} className="mt-1 size-4 shrink-0" />
      {total > 0 ? "I accept the test-payment terms. Places are reserved for up to 10 minutes. Confirmed paid bookings are final for voluntary changes. Event cancellation and ineligible captures are refunded. No real money is charged." : "I accept the free admission terms. I may cancel the entire booking before the event starts if no guest has checked in. Each ticket admits one guest once."}
    </label>
    <button className={buttonClass}>{total ? "Reserve and pay in TEST mode" : "Confirm free booking"}</button>
  </form>;
}
