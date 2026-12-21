import { isOwnerEmail } from "@/lib/admin";
import { publicName } from "@/lib/community";
import { prisma } from "@/lib/prisma";
import { getActiveSession } from "@/lib/session";
import { redirect } from "next/navigation";
import AdminPanel, { type AdminComment, type AdminUser } from "@/components/admin-panel";

export const metadata = { title: "Panel de administración — OpinaAnime" };

const COMMENTS_LIMIT = 300;

export default async function AdminPage() {
  const session = await getActiveSession();
  if (!session) redirect("/login");
  if (session.user.role !== "ADMIN") redirect("/");

  const [rawUsers, rawComments, totalComments] = await Promise.all([
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        username: true,
        bannedAt: true,
        createdAt: true,
        members: {
          orderBy: { createdAt: "asc" },
          select: { member: { select: { id: true, name: true, username: true } } },
        },
        _count: { select: { recommendations: true, forumItems: true, comments: true, votes: true } },
      },
    }),
    prisma.comment.findMany({
      orderBy: { createdAt: "desc" },
      take: COMMENTS_LIMIT,
      select: {
        id: true,
        body: true,
        gifUrl: true,
        createdAt: true,
        parentId: true,
        author: { select: { id: true, name: true, username: true, email: true } },
        recommendation: {
          select: { id: true, title: true, authorId: true, owner: { select: { id: true, name: true, username: true } } },
        },
        _count: { select: { replies: true } },
      },
    }),
    prisma.comment.count(),
  ]);

  const users: AdminUser[] = rawUsers.map((u) => ({
    id: u.id,
    name: u.name,
    username: u.username,
    email: u.email,
    role: u.role === "ADMIN" || isOwnerEmail(u.email) ? "ADMIN" : "USER",
    isOwner: isOwnerEmail(u.email),
    bannedAt: u.bannedAt?.toISOString() ?? null,
    createdAt: u.createdAt.toISOString(),
    recommendations: u._count.recommendations,
    forumAnimes: u._count.forumItems,
    members: u.members.map(({ member }) => ({ id: member.id, name: publicName(member) })),
    comments: u._count.comments,
    votes: u._count.votes,
  }));

  const comments: AdminComment[] = rawComments.map((c) => ({
    id: c.id,
    body: c.body,
    gifUrl: c.gifUrl,
    createdAt: c.createdAt.toISOString(),
    parentId: c.parentId,
    replies: c._count.replies,
    author: c.author,
    recommendation: { id: c.recommendation.id, title: c.recommendation.title, authorId: c.recommendation.authorId },
    forum: {
      ownerId: c.recommendation.owner.id,
      name: publicName(c.recommendation.owner),
      username: c.recommendation.owner.username,
    },
  }));

  return (
    <AdminPanel
      currentUser={session.user}
      users={users}
      comments={comments}
      totalComments={totalComments}
      commentsLimit={COMMENTS_LIMIT}
    />
  );
}
