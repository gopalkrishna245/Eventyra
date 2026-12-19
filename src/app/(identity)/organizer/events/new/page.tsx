import { requireOrganizer } from "@/server/access";
import { categories } from "@/server/catalog";
import { Heading } from "../../../fields";
import { EventEditor } from "../editor";

export default async function NewEvent({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireOrganizer();
  return <><Heading>Create event</Heading>
    {(await searchParams).status && <p role="status">Check event dates, tier names, sale windows and total capacity.</p>}
    <EventEditor categories={await categories()} />
  </>;
}
