import { z } from "zod";
import { database } from "@/server/db";
import { currentUser } from "@/server/auth";
import { visibleEvent } from "@/server/catalog";
import { bannerUrl } from "@/server/banner";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await context.params).id).data;
  const missing = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  if (!id) return missing();
  const db = database();
  let image = await db.eventImage.findFirst({ where: { id, event: visibleEvent }, select: { publicId: true } });
  if (!image) {
    const actor = await currentUser();
    if (!actor?.verifiedAt || (actor.role !== "ADMIN" && actor.role !== "ORGANIZER")) return missing();
    image = await db.eventImage.findFirst({ where: {
      id,
      ...(actor.role === "ORGANIZER" && { event: { organizer: { userId: actor.id, status: "APPROVED" } } }),
    }, select: { publicId: true } });
  }
  if (!image) return missing();
  try {
    const upstream = await fetch(bannerUrl(image.publicId), {
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000),
    });
    if (!upstream.ok || !upstream.headers.get("content-type")?.startsWith("image/webp")) return missing();
    return new Response(upstream.body, { headers: {
      "Content-Type": "image/webp", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store",
    } });
  } catch {
    return missing();
  }
}
