import { prisma } from "@/lib/prisma";
import { getReactionState } from "@/lib/reactions";
import { getActiveSession } from "@/lib/session";
import { NextResponse } from "next/server";

/**
 * Alterna el "me gusta". Al darlo, si el usuario tenía "No me gusta" se le quita
 * (son excluyentes); el comentario que justificaba el dislike queda publicado.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getActiveSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  const { id: recommendationId } = await params;
  const userId = session.user.id;

  // Verificar que la recomendación exista
  const recommendation = await prisma.recommendation.findUnique({
    where: { id: recommendationId },
    select: { id: true },
  });

  if (!recommendation) {
    return NextResponse.json(
      { error: "Recomendación no encontrada." },
      { status: 404 }
    );
  }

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
