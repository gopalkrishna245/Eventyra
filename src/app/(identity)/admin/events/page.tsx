import { EventsList } from "./events-list";

export default async function Page({ searchParams }: { searchParams: Promise<{ after?: string }> }) {
  return <EventsList queue={false} after={(await searchParams).after} />;
}
