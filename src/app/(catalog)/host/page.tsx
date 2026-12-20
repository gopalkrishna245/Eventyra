import Link from "next/link";
import { ArrowRight, CalendarDays, ClipboardCheck, Ticket } from "lucide-react";
import { buttonClass } from "@/app/(identity)/fields";
import { SignOut } from "@/app/(identity)/account/signout";
import { currentUser } from "@/server/auth";
import { database } from "@/server/db";

const steps = [
  { title: "Set up your organizer account", detail: "Submit your organization name and contact information for approval.", icon: ClipboardCheck },
  { title: "Create your event", detail: "Add the venue, schedule, capacity, description and free ticket types. Submit the event for review.", icon: CalendarDays },
  { title: "Manage admission", detail: "After publication, share your event, view bookings and check attendees in using their QR tickets.", icon: Ticket },
];

export default async function Host() {
  const configured = process.env.DATABASE_URL && process.env.NEXTAUTH_SECRET && process.env.NEXTAUTH_URL;
  const user = configured ? await currentUser() : null;
  const application = user?.verifiedAt && user.role !== "ADMIN" ? await database().organizerProfile.findUnique({
    where: { userId: user.id }, select: { status: true },
  }) : null;

  return <div className="mx-auto max-w-4xl space-y-8 sm:space-y-10">
    <section className="space-y-5 rounded-2xl border border-border bg-card p-6 sm:p-10">
      <h1 className="editorial-heading text-4xl leading-tight sm:text-5xl">Host an event</h1>
      <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">Organize a workshop, concert, competition, festival or community gathering on Eventyra. Start with free admission and manage tickets and attendance in one place.</p>
      {!user ? <div className="flex flex-wrap items-center gap-4">
        <Link className={buttonClass} href="/login?returnTo=/host">Sign in to host <ArrowRight aria-hidden className="ml-2 size-4" /></Link>
        <Link className="font-medium text-primary underline underline-offset-4" href="/register">Create an account</Link>
      </div> : !user.verifiedAt ? <div className="space-y-3">
        <p>Verify your email before applying to become an organizer.</p>
        <Link className={buttonClass} href="/verify-email">Verify your email</Link>
      </div> : user.role === "ADMIN" ? <div className="space-y-3">
        <p>You are signed in as an administrator. Use your separate organizer email and password to create events. Signing in again with the administrator account returns to this page.</p>
        <div className="flex flex-wrap items-center gap-4">
          <SignOut label="Switch to organizer account" callbackUrl="/login?returnTo=/host" />
          <Link className="font-medium text-primary underline underline-offset-4" href="/admin/organizers">Review organizer applications</Link>
        </div>
      </div> : user.role === "ORGANIZER" && application?.status === "APPROVED" ? <div className="flex flex-wrap items-center gap-4">
        <Link className={buttonClass} href="/organizer/events/new">Create event <ArrowRight aria-hidden className="ml-2 size-4" /></Link>
        <Link className="font-medium text-primary underline underline-offset-4" href="/organizer">Organizer workspace</Link>
      </div> : <div className="space-y-3">
        {application?.status === "PENDING" && <p>Your organizer application is awaiting administrator approval.</p>}
        <Link className={buttonClass} href="/account/organizer-application">{application ? "View organizer application" : "Apply as an organizer"} <ArrowRight aria-hidden className="ml-2 size-4" /></Link>
      </div>}
    </section>
    <section aria-labelledby="host-process" className="space-y-4">
      <h2 id="host-process" className="editorial-heading text-3xl">How hosting works</h2>
      <div className="divide-y divide-border rounded-xl border border-border bg-card">
        {steps.map(({ title, detail, icon: Icon }) => <div key={title} className="flex items-start gap-4 p-5 sm:p-6">
          <Icon aria-hidden className="mt-0.5 size-6 shrink-0 text-primary" strokeWidth={1.7} />
          <div className="space-y-1"><h3 className="font-semibold">{title}</h3><p className="text-sm leading-relaxed text-muted-foreground">{detail}</p></div>
        </div>)}
      </div>
    </section>
  </div>;
}
