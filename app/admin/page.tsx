import type { Prisma } from "@prisma/client";
import { isOwnerEmail } from "@/lib/admin";
import { REPORT_REASONS, isReportReason, publicName } from "@/lib/community";
import { prisma } from "@/lib/prisma";
import { getActiveSession } from "@/lib/session";
import { redirect } from "next/navigation";
import AdminPanel, { type AdminComment, type AdminReport, type AdminUser } from "@/components/admin-panel";

export const metadata = { title: "Panel de administración — OpinaAnime" };

const COMMENTS_LIMIT = 300;

const commentSelect = {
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
} satisfies Prisma.CommentSelect;

function toAdminComment(c: Prisma.CommentGetPayload<{ select: typeof commentSelect }>): AdminComment {
  return {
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
  };
}

export default async function AdminPage() {
  const session = await getActiveSession();
  if (!session) redirect("/login");
  if (session.user.role !== "ADMIN") redirect("/");

  const [rawUsers, rawComments, totalComments, rawReported] = await Promise.all([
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
      select: commentSelect,
    }),
    prisma.comment.count(),
    prisma.comment.findMany({
      where: { reports: { some: { resolvedAt: null } } },
      orderBy: { createdAt: "desc" },
      select: {
        ...commentSelect,
        reports: {
          where: { resolvedAt: null },
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            reason: true,
            details: true,
            createdAt: true,
            reporter: { select: { id: true, name: true, username: true } },
          },
        },
      },
    }),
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

  const comments = rawComments.map(toAdminComment);
  const reports: AdminReport[] = rawReported.map(({ reports: items, ...comment }) => ({
    comment: toAdminComment(comment),
    items: items.map((r) => ({
      id: r.id,
      reason: isReportReason(r.reason) ? REPORT_REASONS[r.reason] : r.reason,
      details: r.details,
      createdAt: r.createdAt.toISOString(),
      reporter: { id: r.reporter.id, name: publicName(r.reporter) },
    })),
  }));

  return (
    <AdminPanel
      currentUser={session.user}
      users={users}
      comments={comments}
      reports={reports}
      totalComments={totalComments}
      commentsLimit={COMMENTS_LIMIT}
    />
  );
}
