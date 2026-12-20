import { prisma } from "@/lib/prisma";
import { getActiveSession } from "@/lib/session";
import { redirect } from "next/navigation";
import ActivityPanel, { type ActivityData } from "@/components/activity-panel";

export const metadata = { title: "Mi actividad — OpinaAnime" };

export default async function ActivityPage() {
  const session = await getActiveSession();
  if (!session) redirect("/login");
  const userId = session.user.id;

  const animeSelect = { id: true, title: true, imageUrl: true, status: true } as const;

  const [recommendations, comments, votes, dislikes] = await Promise.all([
    prisma.recommendation.findMany({
      where: { authorId: userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        imageUrl: true,
        status: true,
        tier: true,
        createdAt: true,
        _count: { select: { comments: true, votes: true } },
      },
    }),
    prisma.comment.findMany({
      where: { authorId: userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        body: true,
        gifUrl: true,
        createdAt: true,
        parentId: true,
        dislike: { select: { id: true } },
        _count: { select: { replies: true } },
        recommendation: { select: animeSelect },
      },
    }),
    prisma.vote.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: { id: true, createdAt: true, recommendation: { select: animeSelect } },
    }),
    prisma.dislike.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        createdAt: true,
        comment: { select: { id: true, body: true, gifUrl: true } },
        recommendation: { select: animeSelect },
      },
    }),
  ]);

  const data: ActivityData = {
    recommendations: recommendations.map((r) => ({
      id: r.id,
      title: r.title,
      imageUrl: r.imageUrl,
      status: r.status,
      tier: r.tier,
      createdAt: r.createdAt.toISOString(),
      commentsCount: r._count.comments,
      votesCount: r._count.votes,
    })),
    comments: comments.map((c) => ({
      id: c.id,
      body: c.body,
      gifUrl: c.gifUrl,
      createdAt: c.createdAt.toISOString(),
      isReply: Boolean(c.parentId),
      replies: c._count.replies,
      isDislike: Boolean(c.dislike),
      anime: c.recommendation,
    })),
    votes: votes.map((v) => ({ id: v.id, createdAt: v.createdAt.toISOString(), anime: v.recommendation })),
    dislikes: dislikes.map((d) => ({
      id: d.id,
      createdAt: d.createdAt.toISOString(),
      comment: d.comment,
      anime: d.recommendation,
    })),
  };

  return <ActivityPanel currentUser={session.user} initialData={data} />;
}
