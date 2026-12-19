import { register } from "../actions";
import { buttonClass, Field, Heading, Notice, type IdentityPage } from "../fields";

export default async function Page({ searchParams }: IdentityPage) {
  return <><Heading>Create an account</Heading><Notice status={(await searchParams).status} />
    <form data-authentication action={register} className="grid gap-4">
      <Field label="Name" name="name" autoComplete="name" required maxLength={100} />
      <Field label="Email" name="email" type="email" autoComplete="email" required maxLength={254} />
      <Field label="Password (at least 12 characters)" name="password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required />
      <button className={buttonClass}>Create account</button>
    </form></>;
}
