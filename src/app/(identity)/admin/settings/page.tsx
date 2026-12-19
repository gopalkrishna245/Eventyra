import Link from "next/link";
import { requireAdmin } from "@/server/access";
import { Heading } from "../../fields";
import { paidEnabled } from "@/server/razorpay";

export default async function Settings() {
  const user = await requireAdmin();
  return <><Heading>Administrator settings</Heading>
    <p>{user.name} · {user.email}</p>
    <p>Razorpay TEST checkout is {paidEnabled() ? "enabled" : "disabled"} for this environment.</p>
    <p>Multi-factor authentication is required for administrator sign-in. Device recovery is handled by an authorized operator.</p>
    <Link href="/account/profile">Personal profile and preferences</Link>
    <Link href="/forgot-password">Request password recovery</Link>
  </>;
}
