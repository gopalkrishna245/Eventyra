import { EventsList } from "../events/events-list";

export default async function Page({ searchParams }: { searchParams: Promise<{ after?: string }> }) {
  return <EventsList queue after={(await searchParams).after} />;
}
