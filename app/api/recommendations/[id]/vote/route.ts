import { prisma } from "@/lib/prisma";
import { requireRecommendation } from "@/lib/forum";
import { getReactionState } from "@/lib/reactions";
import { NextResponse } from "next/server";

/**
 * Alterna el "me gusta". Al darlo, si el usuario tenía "No me gusta" se le quita
 * (son excluyentes); el comentario que justificaba el dislike queda publicado.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: recommendationId } = await params;
  const access = await requireRecommendation(recommendationId);
  if (access.error) return access.error;
  const userId = access.user.id;

  const existingVote = await prisma.vote.findUnique({
    where: { userId_recommendationId: { userId, recommendationId } },
    select: { id: true },
  });

  if (existingVote) {
    // Ya votó -> quitar like
    await prisma.vote.deleteMany({ where: { id: existingVote.id } });
  } else {
    // Dar like y quitar el dislike, si lo había
    await prisma.$transaction([
      prisma.dislike.deleteMany({ where: { userId, recommendationId } }),
      prisma.vote.upsert({
        where: { userId_recommendationId: { userId, recommendationId } },
        create: { userId, recommendationId },
        update: {},
      }),
    ]);
  }

  return NextResponse.json(await getReactionState(recommendationId, userId));
}
