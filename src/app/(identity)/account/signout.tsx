"use client";
import { signOut } from "next-auth/react";
import { buttonClass } from "../fields";

export function SignOut({ label = "Sign out", callbackUrl = "/login" }: { label?: string; callbackUrl?: string }) {
  return <button className={buttonClass} onClick={() => void signOut({ callbackUrl })}>{label}</button>;
}
