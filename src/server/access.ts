import "server-only";
import { redirect } from "next/navigation";
import { currentUser } from "./auth";
import { database } from "./db";
import { safeReturnPath } from "@/lib/return-path";

export async function requireAccount(returnTo?: string) {
  const user = await currentUser();
  if (!user) redirect(returnTo ? "/login?returnTo=" + encodeURIComponent(safeReturnPath(returnTo)) : "/login");
  return user;
}

export async function requireAdmin() {
  const user = await requireAccount();
  if (user.role !== "ADMIN" || !user.verifiedAt) redirect("/account?status=forbidden");
  return user;
}

export async function requireOrganizer() {
  const user = await requireAccount();
  if (user.role !== "ORGANIZER" || !user.verifiedAt) redirect("/account?status=forbidden");
  const application = await database().organizerProfile.findFirst({
    where: { userId: user.id, status: "APPROVED" }, select: { id: true },
  });
  if (!application) redirect("/account?status=forbidden");
  return { user, organizerId: application.id };
}
