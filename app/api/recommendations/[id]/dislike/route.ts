import { prisma } from "@/lib/prisma";
import { validateDislikeReason } from "@/lib/community";
import { isAllowedGifUrl } from "@/lib/gifs";
import { getReactionState } from "@/lib/reactions";
import { getActiveSession } from "@/lib/session";
import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";

class AlreadyDislikedError extends Error {}

const ALREADY_DISLIKED = "Ya marcaste este anime con \"No me gusta\".";

/**
 * Da "No me gusta" a un anime. Es obligatorio dejar un comentario que lo justifique:
 * el comentario (top-level en el hilo) y el dislike se crean en una sola transacción.
 * Si el usuario tenía "me gusta", se le quita (son excluyentes).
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

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Solicitud no válida." }, { status: 400 });
  }

  const text = String(body.body ?? "").trim();
  const reasonError = validateDislikeReason(text);
  if (reasonError) {
    return NextResponse.json({ error: reasonError }, { status: 400 });
  }

  const rawGif = body.gifUrl;
  if (rawGif != null && rawGif !== "" && !isAllowedGifUrl(rawGif)) {
    return NextResponse.json({ error: "Ese GIF no es válido." }, { status: 400 });
  }
  const gifUrl = isAllowedGifUrl(rawGif) ? rawGif : null;

  const exists = await prisma.recommendation.findUnique({
    where: { id: recommendationId },
    select: { id: true },
  });
  if (!exists) {
    return NextResponse.json({ error: "Recomendación no encontrada." }, { status: 404 });
  }

  let comment;
  try {
    comment = await prisma.$transaction(async (tx) => {
      const existing = await tx.dislike.findUnique({
        where: { userId_recommendationId: { userId, recommendationId } },
        select: { id: true },
      });
      if (existing) throw new AlreadyDislikedError();

      const created = await tx.comment.create({
        data: { body: text, gifUrl, authorId: userId, recommendationId, parentId: null },
        include: {
          author: { select: { id: true, name: true, email: true, role: true } },
        },
      });
      await tx.dislike.create({
        data: { userId, recommendationId, commentId: created.id },
      });
      await tx.vote.deleteMany({ where: { userId, recommendationId } });
      return created;
    });
  } catch (error) {
    const isUniqueViolation =
      error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
    if (error instanceof AlreadyDislikedError || isUniqueViolation) {
      return NextResponse.json({ error: ALREADY_DISLIKED }, { status: 409 });
    }
    throw error;
  }

  const state = await getReactionState(recommendationId, userId);
  return NextResponse.json({ comment: { ...comment, isDislike: true }, ...state }, { status: 201 });
}

/** Quita la marca de "No me gusta". El comentario que la justificaba queda publicado. */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getActiveSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  const { id: recommendationId } = await params;
  const userId = session.user.id;

  await prisma.dislike.deleteMany({ where: { userId, recommendationId } });

  const state = await getReactionState(recommendationId, userId);
  return NextResponse.json(state);
}
