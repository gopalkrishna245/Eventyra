import Link from "next/link";

export default function Privacy() {
  return <div className="max-w-2xl space-y-5">
    <h1 className="text-4xl font-bold tracking-tight">Pilot data notice</h1>
    <p>This development environment stores account details, named booking guests, admission history, reviews, support requests and operational audit records to provide the event service.</p>
    <p>Approved organizers can access the roster and booking details for their own events. Administrators can review operational records. The platform uses infrastructure and sandbox services including PostgreSQL, media storage, email delivery and Razorpay TEST MODE.</p>
    <p>Reviews approved for publication appear under the label Verified attendee. Organizer exports include limited roster fields. Private QR credentials and login secrets are excluded.</p>
    <p>Use test data during development. Retention schedules and the production privacy policy require release review. Send questions through the <Link className="underline" href="/contact">contact page</Link>.</p>
  </div>;
}
