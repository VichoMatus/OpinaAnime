import { notFound } from "next/navigation";
import AnimeThread from "@/components/anime-thread";
import { canViewForum, forumInfo, publicUserSelect, toPublicUser } from "@/lib/forum";
import { prisma } from "@/lib/prisma";
import { requirePageSession } from "@/lib/session";

interface AnimePageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function AnimePage(props: AnimePageProps) {
  const { id } = await props.params;
  const searchParams = await props.searchParams;
  const { user } = await requirePageSession(`/anime/${encodeURIComponent(id)}`);

  const rec = await prisma.recommendation.findUnique({
    where: { id },
    include: {
      owner: { select: publicUserSelect },
      author: { select: publicUserSelect },
      comments: {
        orderBy: { createdAt: "asc" },
        include: { author: { select: publicUserSelect }, dislike: { select: { id: true } } },
      },
      _count: { select: { votes: true, dislikes: true } },
      votes: { where: { userId: user.id }, select: { id: true } },
      dislikes: { where: { userId: user.id }, select: { id: true } },
    },
  });

  if (!rec || !(await canViewForum(rec.ownerId, user))) notFound();

  return (
    <AnimeThread
      forum={await forumInfo(rec.owner, user)}
      recommendation={{
        id: rec.id,
        mal_id: rec.mal_id,
        title: rec.title,
        imageUrl: rec.imageUrl,
        rationale: rec.rationale,
        adminReview: rec.adminReview,
        tier: rec.tier,
        score: rec.score,
        status: rec.status,
        createdAt: rec.createdAt,
        authorId: rec.authorId,
        author: toPublicUser(rec.author),
        comments: rec.comments.map(({ dislike, author, ...comment }) => ({
          ...comment,
          isDislike: Boolean(dislike),
          author: toPublicUser(author),
        })),
        votesCount: rec._count.votes,
        hasVoted: rec.votes.length > 0,
        dislikesCount: rec._count.dislikes,
        hasDisliked: rec.dislikes.length > 0,
      }}
      currentUser={{ id: user.id, name: user.name, email: user.email, role: user.role }}
      notice={typeof searchParams.notice === "string" ? searchParams.notice : undefined}
      openDislike={searchParams.dislike === "1"}
    />
  );
}
