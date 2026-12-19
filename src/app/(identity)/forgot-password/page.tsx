import { forgot } from "../actions";
import { buttonClass, Field, Heading, Notice, type IdentityPage } from "../fields";

export default async function Page({ searchParams }: IdentityPage) {
  return <><Heading>Recover your account</Heading><Notice status={(await searchParams).status} />
    <form action={forgot} className="grid max-w-md gap-4">
      <Field label="Email" name="email" type="email" autoComplete="email" required maxLength={254} />
      <button className={buttonClass}>Send reset link</button>
    </form></>;
}
