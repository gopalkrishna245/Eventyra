import { z } from "zod";
import QRCode from "qrcode";
import { currentUser } from "@/server/auth";
import { database } from "@/server/db";
import { revealTicket } from "@/server/ticket-token";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  const id = z.uuid().safeParse((await params).id).data;
  const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
  if (!user || !id) return new Response(null, { status: 404, headers });
  const ticket = await database().digitalTicket.findFirst({ where: { id, voidedAt: null, checkIn: null,
    guest: { bookingItem: { booking: { userId: user.id, status: "CONFIRMED", event: { status: "PUBLISHED" } } } },
  } });
  if (!ticket) return new Response(null, { status: 404, headers });
  const png = await QRCode.toBuffer(revealTicket(ticket), { width: 320, margin: 4, errorCorrectionLevel: "M" });
  return new Response(new Uint8Array(png), { headers: { ...headers, "Content-Type": "image/png" } });
}
