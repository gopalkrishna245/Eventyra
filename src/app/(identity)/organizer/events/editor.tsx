import { CsrfField } from "@/components/csrf-field";
import { Field, buttonClass, inputClass } from "../../fields";
import { localInput } from "@/lib/catalog";
import { saveEvent } from "@/app/catalog-actions";
import { TierFields } from "./tiers";
import type { Event, TicketType } from "@/generated/prisma/client";

export function EventEditor({ event, categories }: {
  event?: Event & { tiers: TicketType[] };
  categories: { id: string; name: string }[];
}) {
  const tiers = event?.tiers.map((tier) => ({
    key: tier.id, name: tier.name, capacity: String(tier.capacity),
    price: String(tier.pricePaise / 100),
    start: localInput(tier.saleStart), end: localInput(tier.saleEnd),
  }));
  return <form action={saveEvent} className="grid gap-6"><CsrfField />
    {event && <><input type="hidden" name="id" value={event.id} /><input type="hidden" name="version" value={event.version} /></>}
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Event title" name="title" defaultValue={event?.title} minLength={2} maxLength={100} required />
      <label className="grid gap-1.5 text-sm font-medium">Category
        <select className={inputClass} name="categoryId" defaultValue={event?.categoryId ?? ""} required>
          <option value="" disabled>Choose a category</option>
          {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
        </select>
      </label>
    </div>
    <label className="grid gap-2 text-sm">Description<textarea className={inputClass} name="description" rows={4}
      defaultValue={event?.description} required minLength={10} maxLength={4000} /></label>
    <label className="grid gap-2 text-sm">Schedule<textarea className={inputClass} name="schedule" rows={3}
      defaultValue={event?.schedule} required minLength={3} maxLength={2000} /></label>
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Venue" name="venue" defaultValue={event?.venue} required maxLength={100} />
      <Field label="City" name="city" defaultValue={event?.city} required maxLength={100} />
      <Field label="Street address" name="address" defaultValue={event?.address} required maxLength={300} />
      <Field label="Venue capacity" name="capacity" type="number" min={1} max={10000} defaultValue={event?.capacity} required />
      <Field label="Event starts (IST)" name="startsAt" type="datetime-local" defaultValue={event && localInput(event.startsAt)} required />
      <Field label="Event ends (IST)" name="endsAt" type="datetime-local" defaultValue={event && localInput(event.endsAt)} required />
    </div>
    <TierFields initial={tiers} />
    <button className={buttonClass}>Save draft</button>
  </form>;
}
