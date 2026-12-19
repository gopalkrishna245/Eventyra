import Link from "next/link";
import { resetPassword } from "../actions";
import { buttonClass, Field, Heading, type IdentityPage } from "../fields";

export default async function Page({ searchParams }: IdentityPage) {
  const { token } = await searchParams;
  return <><Heading>Reset your password</Heading>
    {token ? <form action={resetPassword} className="grid max-w-md gap-4">
      <input type="hidden" name="token" value={token} />
      <Field label="New password (at least 12 characters)" name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={128} />
      <button className={buttonClass}>Update password</button>
    </form> : <Link href="/forgot-password">Request a reset link</Link>}</>;
}
