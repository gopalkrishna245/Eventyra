"use client";

import { useState } from "react";
import { Field } from "../../fields";

type Tier = { key: string; name?: string; capacity?: string; start?: string; end?: string; price?: string };

export function TierFields({ initial }: { initial?: Tier[] }) {
  const [rows, setRows] = useState(initial?.length ? initial : [{ key: "first" }]);
  return <fieldset className="grid gap-4">
    <legend className="mb-3 text-xl font-semibold">Ticket tiers</legend>
    {rows.map((tier, index) => <fieldset key={tier.key} className="grid gap-3 rounded-xl border border-border p-4 sm:grid-cols-2">
      <legend className="px-2 text-sm font-medium">Tier {index + 1}</legend>
      <Field label="Tier name" name="tierName" defaultValue={tier.name} required maxLength={100} />
      <Field label="Tier capacity" name="tierCapacity" type="number" min={1} max={10000} defaultValue={tier.capacity} required />
      <Field label="Price (₹, 0 for free)" name="tierPrice" type="number" min={0} max={100000} step="0.01" defaultValue={tier.price ?? "0"} required />
      <Field label="Sales open (IST)" name="tierStart" type="datetime-local" defaultValue={tier.start} required />
      <Field label="Sales close (IST)" name="tierEnd" type="datetime-local" defaultValue={tier.end} required />
      {rows.length > 1 && <button type="button" className="w-fit text-sm underline"
        onClick={() => setRows((current) => current.filter((row) => row.key !== tier.key))}>Remove tier {index + 1}</button>}
    </fieldset>)}
    {rows.length < 10 && <button type="button" className="w-fit rounded-lg border border-border px-3 py-2 text-sm font-semibold"
      onClick={() => setRows((current) => [...current, { key: crypto.randomUUID() }])}>Add tier</button>}
  </fieldset>;
}
