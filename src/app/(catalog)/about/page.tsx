import Link from "next/link";

export default function About() {
  return <div className="max-w-2xl space-y-5">
    <h1 className="text-4xl font-bold tracking-tight">About Eventyra</h1>
    <p>Eventyra helps people discover events at venues across India. Organizers submit their listings for review before they appear in the public catalog.</p>
    <p>Explore by city, category or date, and check the organizer, schedule and venue before making plans.</p>
    <Link className="font-semibold text-primary underline" href="/explore">Explore upcoming events</Link>
  </div>;
}
