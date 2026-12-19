export const inputClass = "min-h-11 w-full min-w-0 rounded-lg border border-control-border bg-background px-3 py-2 focus-visible:outline-2 focus-visible:outline-primary";
export const buttonClass = "inline-flex min-h-11 w-fit items-center justify-center rounded-lg bg-primary px-4 py-2.5 font-semibold text-primary-foreground hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60";

export function Field({ label, ...props }: React.ComponentProps<"input"> & { label: string }) {
  return <label className="grid gap-1.5 text-sm font-medium">{label}<input className={inputClass} {...props} /></label>;
}

export function Notice({ status }: { status?: string }) {
  const messages: Record<string, string> = {
    sent: "If the address is eligible, an email will arrive shortly.",
    invalid: "Check the fields and try again.",
    expired: "This request could not be completed. Request another link and try again.",
    verified: "Email verified. You can now sign in.",
    reset: "Password updated. Sign in with your new password.",
    forbidden: "You do not have access to that area.",
    limited: "Too many requests. Wait a moment and try again.",
    saved: "Your changes were saved.",
    conflict: "The request is no longer valid. Review the current record and try again.",
  };
  return status && Object.hasOwn(messages, status)
    ? <p role="status" className="rounded-lg border border-border bg-background p-3">{messages[status]}</p> : null;
}

export function Heading({ children }: { children: React.ReactNode }) {
  return <h1 className="text-3xl font-semibold tracking-tight">{children}</h1>;
}

export type IdentityPage = { searchParams: Promise<{ status?: string; token?: string; q?: string; after?: string }> };

