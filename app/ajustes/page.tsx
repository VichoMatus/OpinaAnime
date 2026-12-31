import SettingsPanel from "@/components/settings-panel";
import { publicUserSelect, toPublicUser } from "@/lib/forum";
import { prisma } from "@/lib/prisma";
import { requirePageSession } from "@/lib/session";

export const metadata = { title: "Ajustes — OpinaAnime" };

export default async function SettingsPage() {
  const session = await requirePageSession("/ajustes");
  const userId = session.user.id;

  const [me, members, memberships] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { inviteCode: true, isPublic: true } }),
    prisma.membership.findMany({
      where: { ownerId: userId },
      orderBy: { createdAt: "asc" },
      select: { member: { select: publicUserSelect } },
    }),
    prisma.membership.findMany({
      where: { memberId: userId },
      orderBy: { createdAt: "asc" },
      select: { owner: { select: publicUserSelect } },
    }),
  ]);

  return (
    <SettingsPanel
      user={session.user}
      initialInviteCode={me.inviteCode}
      initialIsPublic={me.isPublic}
      initialMembers={members.map((m) => toPublicUser(m.member))}
      initialForums={memberships.map((m) => ({ ...toPublicUser(m.owner), username: m.owner.username }))}
    />
  );
}
