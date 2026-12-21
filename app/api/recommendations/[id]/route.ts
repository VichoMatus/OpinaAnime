import { NextResponse } from "next/server";
import { isAnimeStatus, isValidScore, recommendationDeleteBlock, type AnimeStatus } from "@/lib/community";
import { requireRecommendation } from "@/lib/forum";
import { prisma } from "@/lib/prisma";
import { isTier, type Tier } from "@/lib/tier-styles";

type Context = { params: Promise<{ id: string }> };

/** Cambiar estado, tier, nota o reseña: el dueño del foro o un admin del sitio. */
export async function PATCH(request: Request, { params }: Context) {
  const access = await requireRecommendation((await params).id);
  if (access.error) return access.error;
  const { user, recommendation } = access;

  if (recommendation.ownerId !== user.id && user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Solo el dueño del foro puede cambiar el estado, el tier, la nota o la reseña." },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Solicitud no válida." }, { status: 400 });
  }

  const data: { tier?: Tier | null; status?: AnimeStatus; score?: number | null; adminReview?: string | null } = {};

  if (body.tier !== undefined) {
    const tier = body.tier || null;
    if (tier !== null && !isTier(tier)) return NextResponse.json({ error: "Tier no válido." }, { status: 400 });
    data.tier = tier;
  }
  if (body.status !== undefined) {
    if (!isAnimeStatus(body.status)) return NextResponse.json({ error: "Estado no válido." }, { status: 400 });
    data.status = body.status;
  }
  if (body.score !== undefined) {
    if (body.score !== null && !isValidScore(body.score)) {
      return NextResponse.json({ error: "La nota debe ser un número entero del 1 al 10." }, { status: 400 });
    }
    data.score = body.score;
  }
  if (body.adminReview !== undefined) {
    data.adminReview = body.adminReview ? String(body.adminReview).trim() || null : null;
  }

  // Quien recomendó merece una respuesta: terminar un anime recomendado exige reseña.
  // Los que agregó el propio dueño no la necesitan.
  const isRecommended = recommendation.authorId !== recommendation.ownerId;
  const review = data.adminReview !== undefined ? data.adminReview : recommendation.adminReview;
  if (data.status === "COMPLETED" && isRecommended && !review?.trim()) {
    return NextResponse.json(
      { error: "Debes escribir tu opinión final antes de marcar el anime como Terminado" },
      { status: 400 }
    );
  }

  const updated = await prisma.recommendation.update({
    where: { id: recommendation.id },
    data,
    select: { id: true, tier: true, status: true, score: true, adminReview: true },
  });
  return NextResponse.json(updated);
}

export async function DELETE(_request: Request, { params }: Context) {
  const access = await requireRecommendation((await params).id);
  if (access.error) return access.error;
  const { user, recommendation } = access;

  const canModerate = recommendation.ownerId === user.id || user.role === "ADMIN";
  if (!canModerate) {
    if (recommendation.authorId !== user.id) {
      return NextResponse.json({ error: "No tienes permisos para eliminar esta recomendación." }, { status: 403 });
    }
    const block = recommendationDeleteBlock({
      status: recommendation.status,
      commentsCount: recommendation._count.comments,
    });
    if (block) return NextResponse.json({ error: block }, { status: 403 });
  }

  await prisma.recommendation.delete({ where: { id: recommendation.id } });
  return NextResponse.json({ success: true, message: "Recomendación eliminada exitosamente." });
}
