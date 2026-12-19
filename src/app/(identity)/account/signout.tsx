"use client";
import { signOut } from "next-auth/react";
import { buttonClass } from "../fields";

export function SignOut() {
  return <button className={buttonClass} onClick={() => void signOut({ callbackUrl: "/login" })}>Sign out</button>;
}
