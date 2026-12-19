import { BookingsView } from "@/components/operations/bookings-view";
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; filter?: string; after?: string }> }) {
  return <BookingsView scope="admin" query={await searchParams} />;
}
