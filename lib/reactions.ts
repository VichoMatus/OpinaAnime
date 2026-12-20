import { prisma } from "@/lib/prisma";

/** Contadores de "me gusta" / "No me gusta" de un anime y la reacción del usuario actual. */
export async function getReactionState(recommendationId: string, userId: string) {
  const [votesCount, dislikesCount, vote, dislike] = await Promise.all([
    prisma.vote.count({ where: { recommendationId } }),
    prisma.dislike.count({ where: { recommendationId } }),
    prisma.vote.findUnique({
      where: { userId_recommendationId: { userId, recommendationId } },
      select: { id: true },
    }),
    prisma.dislike.findUnique({
      where: { userId_recommendationId: { userId, recommendationId } },
      select: { id: true },
    }),
  ]);
  return { votesCount, dislikesCount, hasVoted: Boolean(vote), hasDisliked: Boolean(dislike) };
}
