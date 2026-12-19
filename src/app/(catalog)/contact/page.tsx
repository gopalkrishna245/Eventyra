import { contact } from "@/app/catalog-actions";
import { Field, buttonClass, inputClass } from "@/app/(identity)/fields";

export default async function Contact({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  return <div className="max-w-xl space-y-5">
    <h1 className="text-4xl font-bold tracking-tight">Contact Eventyra</h1>
    <p className="text-muted-foreground">Send a question or request to the Eventyra team.</p>
    {status === "sent" ? <p role="status">Your message was received.</p> :
      <form action={contact} className="grid gap-4 rounded-2xl border border-border bg-card p-5">
        {status && <p role="status">{status === "limited" ? "Too many requests. Try again in an hour." : "Check your message and try again."}</p>}
        <Field label="Reply email" name="replyEmail" type="email" required maxLength={254} />
        <Field label="Subject" name="subject" required minLength={3} maxLength={120} />
        <label className="grid gap-2 text-sm">Message<textarea className={inputClass} name="body" rows={5} minLength={10} maxLength={2000} required /></label>
        <button className={buttonClass}>Send message</button>
      </form>}
  </div>;
}
