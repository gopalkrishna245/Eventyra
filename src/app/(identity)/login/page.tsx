import Link from "next/link";
import { Heading, Notice, type IdentityPage } from "../fields";
import LoginForm from "./form";
import { safeReturnPath } from "@/lib/return-path";

export default async function Page({ searchParams }: { searchParams: Promise<Awaited<IdentityPage["searchParams"]> & { returnTo?: string }> }) {
  const query = await searchParams;
  const returnTo = safeReturnPath(query.returnTo);
  return <><Heading>Sign in</Heading><Notice status={query.status} />
    {returnTo === "/host" && <p className="text-muted-foreground">Sign in with your organizer account to create events. A verified customer can apply to become an organizer.</p>}
    <LoginForm returnTo={returnTo} />
    <p><Link href="/forgot-password">Forgot password?</Link></p>
    <p><Link href="/register">Create an account</Link></p></>;
}
