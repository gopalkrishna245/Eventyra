import Link from "next/link";
import { resend, verifyLink } from "../actions";
import { buttonClass, Field, Heading, Notice, type IdentityPage } from "../fields";

export default async function Page({ searchParams }: IdentityPage) {
  const { status, token } = await searchParams;
  return <><Heading>Verify your email</Heading><Notice status={status} />
    {token ? <form action={verifyLink} className="grid max-w-md gap-4">
      <input type="hidden" name="token" value={token} />
      <Field label="Password used to register" name="password" type="password" autoComplete="current-password" required maxLength={128} />
      <button className={buttonClass}>Verify email</button>
    </form> : <form action={resend} className="grid max-w-md gap-4">
      <Field label="Email" name="email" type="email" autoComplete="email" required maxLength={254} />
      <button className={buttonClass}>Send verification link</button>
    </form>}
    <Link href="/login">Back to sign in</Link></>;
}
