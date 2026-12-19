import { BookingInspection } from "@/components/operations/bookings-view";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <BookingInspection scope="organizer" id={(await params).id} />;
}
