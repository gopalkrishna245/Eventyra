import { z } from "zod";
import { currentIdentity } from "@/server/auth";
import { identityWrite } from "@/server/identity";
import { csv } from "@/lib/reporting";
import { eventTime } from "@/lib/catalog";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const identity = await currentIdentity();
  if (!identity) return new Response(null, { status: 401 });
  const id = z.uuid().safeParse((await params).id).data;
  if (!id) return new Response(null, { status: 404 });
  const query = new URL(request.url).searchParams.get("q")?.trim().slice(0, 100) ?? "";
  const result = await identityWrite(async (tx) => {
    const user = await tx.user.findFirst({ where: { id: identity.id, sessionVersion: identity.version,
      role: "ORGANIZER", status: "ACTIVE", verifiedAt: { not: null }, application: { status: "APPROVED" } },
      select: { id: true, application: { select: { id: true } } } });
    if (!user?.application) return { status: 403 };
    if (!await tx.event.findFirst({ where: { id, organizerId: user.application.id }, select: { id: true } })) return { status: 404 };
    const rows = await tx.digitalTicket.findMany({ where: { guest: {
      attendeeName: { contains: query, mode: "insensitive" }, bookingItem: { booking: { eventId: id } },
    } }, orderBy: { id: "asc" }, take: 50_001, select: {
      voidedAt: true, checkIn: { select: { scannedAt: true } }, guest: { select: { attendeeName: true,
        bookingItem: { select: { tierNameSnapshot: true, booking: { select: { reference: true, status: true } } } },
      } },
    } });
    if (rows.length > 50_000) return { status: 413 };
    const contents = csv([["Booking reference", "Attendee", "Ticket tier", "Booking status", "Admission", "Check-in (IST)"],
      ...rows.map((row) => [row.guest.bookingItem.booking.reference, row.guest.attendeeName, row.guest.bookingItem.tierNameSnapshot,
        row.guest.bookingItem.booking.status, row.checkIn ? "Admitted" : row.voidedAt ? "Void" : "Pending admission",
        row.checkIn ? eventTime(row.checkIn.scannedAt) : ""])]);
    await tx.auditLog.create({ data: { actorId: user.id, action: "ATTENDEES_EXPORTED", targetId: id, reason: "Exported " + rows.length + " roster records" } });
    return { status: 200, contents };
  });
  if (result.status !== 200) return new Response(null, { status: result.status, headers: { "Cache-Control": "private, no-store" } });
  return new Response(result.contents, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="eventyra-attendees-${id}.csv"`,
    "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
