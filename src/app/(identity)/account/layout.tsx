import { requireAccount } from "@/server/access";
import { database } from "@/server/db";
import { Workspace } from "@/components/operations/workspace";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await requireAccount();
  const preferences = await database().user.findUniqueOrThrow({ where: { id: user.id }, select: { theme: true } });
  return <Workspace area="account" user={{ name: user.name, role: user.role, verified: Boolean(user.verifiedAt), theme: preferences.theme }}>{children}</Workspace>;
}
