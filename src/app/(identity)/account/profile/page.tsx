import { CsrfField } from "@/components/csrf-field";
import { redirect } from "next/navigation";
import Link from "next/link";
import { requireAccount } from "@/server/access";
import { database } from "@/server/db";
import { updateAccountSettings } from "@/app/operations-actions";
import { Field, Heading, Notice, buttonClass, inputClass } from "../../fields";

export default async function Profile({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const user = await requireAccount();
  if (!user.verifiedAt) redirect("/verify-email");
  const profile = await database().user.findUniqueOrThrow({ where: { id: user.id }, select: { bookingEmails: true, theme: true } });
  return <><Heading>Profile</Heading><Notice status={(await searchParams).status} /><p>{user.email}</p>
    <form action={updateAccountSettings} className="grid gap-4"><CsrfField />
      <Field label="Name" name="name" required maxLength={100} defaultValue={user.name} />
      <label className="flex items-center gap-3"><input name="bookingEmails" type="checkbox" defaultChecked={profile.bookingEmails} />Email me booking updates</label>
      <label className="grid gap-2 text-sm font-medium">Appearance<select className={inputClass} name="theme" defaultValue={profile.theme}>
        <option value="SYSTEM">System</option><option value="LIGHT">Light</option><option value="DARK">Dark</option>
      </select></label>
      <button className={buttonClass}>Save profile</button>
    </form><Link href="/forgot-password">Change password via recovery</Link>
  </>;
}
