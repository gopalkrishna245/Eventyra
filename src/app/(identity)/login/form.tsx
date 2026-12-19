"use client";

import { signIn } from "next-auth/react";
import { useState } from "react";
import { buttonClass, Field } from "../fields";

export default function LoginForm({ returnTo }: { returnTo: string }) {
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setMessage("");
    try {
      const result = await signIn("credentials", {
        email: form.get("email"), password: form.get("password"), code: form.get("code"), redirect: false,
      });
      if (result?.ok && !result.error) window.location.assign(returnTo);
      else setMessage("Sign-in failed. Check your credentials or try again later.");
    } catch {
      setMessage("Sign-in is temporarily unavailable.");
    } finally { setPending(false); }
  }
  return <form data-authentication method="post" onSubmit={submit} className="grid gap-4">
    <Field label="Email" name="email" type="email" autoComplete="username" required maxLength={254} />
    <Field label="Password" name="password" type="password" autoComplete="current-password" required maxLength={128} />
    <Field label="Authenticator code (admins only)" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" />
    <button className={buttonClass} disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
    {message && <p role="alert">{message}</p>}
  </form>;
}
