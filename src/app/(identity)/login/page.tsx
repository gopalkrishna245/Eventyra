import Link from "next/link";
import { Heading, Notice, type IdentityPage } from "../fields";
import LoginForm from "./form";
import { safeReturnPath } from "@/lib/return-path";

export default async function Page({ searchParams }: { searchParams: Promise<Awaited<IdentityPage["searchParams"]> & { returnTo?: string }> }) {
  const query = await searchParams;
  return <><Heading>Sign in</Heading><Notice status={query.status} />
    <LoginForm returnTo={safeReturnPath(query.returnTo)} />
    <p><Link href="/forgot-password">Forgot password?</Link></p>
    <p><Link href="/register">Create an account</Link></p></>;
}
