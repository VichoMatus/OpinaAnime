import { prisma } from "@/lib/prisma";
import { publicName } from "@/lib/community";
import { publicUserSelect } from "@/lib/forum";
import { requirePageSession } from "@/lib/session";
import ActivityPanel, { type ActivityData } from "@/components/activity-panel";

export const metadata = { title: "Mi actividad — OpinaAnime" };

export default async function ActivityPage() {
  const session = await requirePageSession("/actividad");
  const userId = session.user.id;

  // Solo foros a los que puede entrar hoy: si salió o lo expulsaron, no ve lo que pasa ahí.
  const isGuest = { owner: { members: { some: { memberId: userId } } } };
  const accessible = { OR: [{ ownerId: userId }, isGuest] };

  const animeSelect = {
    id: true,
    title: true,
    imageUrl: true,
    status: true,
    ownerId: true,
    owner: { select: publicUserSelect },
  } as const;
  type AnimeRow = {
    id: string;
    title: string;
    imageUrl: string;
    status: string;
    ownerId: string;
    owner: { name: string | null; username: string | null };
  };
  const toAnime = ({ ownerId, owner, ...anime }: AnimeRow) => ({
    ...anime,
    forumName: publicName(owner),
    isOwnForum: ownerId === userId,
  });

  const [recommendations, comments, votes, dislikes] = await Promise.all([
    prisma.recommendation.findMany({
      // Los animes del foro propio son su lista, no recomendaciones.
      where: { authorId: userId, ownerId: { not: userId }, ...isGuest },
      orderBy: { createdAt: "desc" },
      select: {
        ...animeSelect,
        tier: true,
        createdAt: true,
        _count: { select: { comments: true, votes: true } },
      },
    }),
    prisma.comment.findMany({
      where: { authorId: userId, recommendation: accessible },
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
      where: { userId, recommendation: accessible },
      orderBy: { createdAt: "desc" },
      select: { id: true, createdAt: true, recommendation: { select: animeSelect } },
    }),
    prisma.dislike.findMany({
      where: { userId, recommendation: accessible },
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
      ...toAnime({ id: r.id, title: r.title, imageUrl: r.imageUrl, status: r.status, ownerId: r.ownerId, owner: r.owner }),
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
      anime: toAnime(c.recommendation),
    })),
    votes: votes.map((v) => ({ id: v.id, createdAt: v.createdAt.toISOString(), anime: toAnime(v.recommendation) })),
    dislikes: dislikes.map((d) => ({
      id: d.id,
      createdAt: d.createdAt.toISOString(),
      comment: d.comment,
      anime: toAnime(d.recommendation),
    })),
  };

  return <ActivityPanel currentUser={session.user} initialData={data} />;
}
