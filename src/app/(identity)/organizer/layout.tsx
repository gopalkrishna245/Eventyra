import { requireOrganizer } from "@/server/access";
import { database } from "@/server/db";
import { Workspace } from "@/components/operations/workspace";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const { user } = await requireOrganizer();
  const preferences = await database().user.findUniqueOrThrow({ where: { id: user.id }, select: { theme: true } });
  return <Workspace area="organizer" user={{ name: user.name, role: user.role, verified: true, theme: preferences.theme }}>{children}</Workspace>;
}
