import Dashboard from "@/components/dashboard";
import { forumInfo, listForumItems, listForums } from "@/lib/forum";
import { prisma } from "@/lib/prisma";
import type { Session } from "next-auth";

/** Carga y muestra un foro. Quien lo llama ya comprobó que el usuario puede verlo. */
export default async function ForumPage({
  owner,
  viewer,
}: {
  owner: { id: string; name: string | null; username: string | null };
  viewer: Session["user"];
}) {
  const forum = await forumInfo(owner, viewer);
  const [items, forums, invite] = await Promise.all([
    listForumItems(owner.id, viewer.id),
    listForums(viewer.id),
    // El link de invitación solo viaja a quien administra el foro.
    forum.canModerate ? prisma.user.findUnique({ where: { id: owner.id }, select: { inviteCode: true } }) : null,
  ]);

  return (
    <Dashboard
      key={owner.id}
      user={{ id: viewer.id, name: viewer.name, email: viewer.email, role: viewer.role }}
      forum={forum}
      forums={forums}
      inviteCode={invite?.inviteCode ?? null}
      initialRecommendations={items}
    />
  );
}
