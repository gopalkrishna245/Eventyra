import Link from "next/link";

export default function Terms() {
  return <div className="max-w-2xl space-y-5">
    <h1 className="text-4xl font-bold tracking-tight">Pilot booking terms</h1>
    <p>Eventyra is currently a development and test platform. Paid checkout uses Razorpay TEST MODE. Never submit real payment details.</p>
    <h2 className="text-xl font-semibold">Admission and booking</h2>
    <p>Each named guest receives one admission credential. Keep it private. A verified customer can hold up to six places per event.</p>
    <h2 className="text-xl font-semibold">Cancellation and refunds</h2>
    <p>Free bookings can be cancelled as a whole before the event begins, provided nobody on the booking has been admitted. Unpaid test reservations expire in up to ten minutes. Confirmed paid test bookings are final for voluntary changes. Eligible event cancellations are refunded through the test provider.</p>
    <p>For access issues, postponements and disputes, <Link className="underline" href="/contact">contact support</Link>. Final commercial and production policies will be reviewed before public launch.</p>
  </div>;
}
