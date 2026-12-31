import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { findSameAnime } from "@/lib/anilist-browse";
import { isAnimeStatus,isValidScore, validateRationale } from "@/lib/community";
import { isMember } from "@/lib/forum";
import { prisma } from "@/lib/prisma";
import { getActiveSession } from "@/lib/session";
import { isTier } from "@/lib/tier-styles";

function duplicate(existing?: { id: string; title: string }) {
  return NextResponse.json(
    { error: "Este anime ya está en el foro.", recommendationId: existing?.id, title: existing?.title },
    { status: 409 }
  );
}

/**
 * Agrega un anime a un foro.
 * - En el foro de otro (forumId): es una recomendación y exige fundamento.
 * - En el propio: el dueño registra un anime suyo con estado, tier, nota y reseña opcionales.
 */
export async function POST(request: Request) {
  const session = await getActiveSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Solicitud no válida." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Solicitud no válida." }, { status: 400 });
  }

  const userId = session.user.id;
  const ownerId = typeof body.forumId === "string" && body.forumId ? body.forumId : userId;
  const isOwn = ownerId === userId;
  if (!isOwn && session.user.role !== "ADMIN" && !(await isMember(ownerId, userId))) {
    return NextResponse.json({ error: "No perteneces a este foro." }, { status: 403 });
  }

  const title = String(body.title ?? "").trim();
  const imageUrl = String(body.imageUrl ?? "").trim();
  const mal_id = parseInt(String(body.mal_id ?? ""), 10) || null;
  if (!title || !/^https?:\/\//.test(imageUrl)) {
    return NextResponse.json({ error: "Faltan el título o la imagen del anime." }, { status: 400 });
  }

  let details: Pick<Prisma.RecommendationUncheckedCreateInput, "rationale" | "status" | "tier" | "tierOrder" | "score" | "adminReview">;
  if (isOwn) {
    const status = body.status ?? "COMPLETED";
    const tier = body.tier || null;
    const score = body.score ?? null;
    if (!isAnimeStatus(status)) return NextResponse.json({ error: "Estado no válido." }, { status: 400 });
    if (tier !== null && !isTier(tier)) return NextResponse.json({ error: "Tier no válido." }, { status: 400 });
    if (score !== null && !isValidScore(score)) {
      return NextResponse.json({ error: "La nota debe ser un número entero del 1 al 10." }, { status: 400 });
    }
    details = {
      rationale: "",
      status,
      tier,
      // Al final de su fila en la Tier List.
      tierOrder: tier ? await prisma.recommendation.count({ where: { ownerId, tier } }) : 0,
      score,
      adminReview: String(body.adminReview ?? "").trim() || null,
    };
  } else {
    const rationale = String(body.rationale ?? "").trim();
    const rationaleError = validateRationale(rationale);
    if (rationaleError) return NextResponse.json({ error: rationaleError }, { status: 400 });
    details = { rationale };
  }

  const findExisting = async () =>
    findSameAnime(
      { mal_id, title },
      await prisma.recommendation.findMany({ where: { ownerId }, select: { id: true, title: true, mal_id: true } })
    );
  const existing = await findExisting();
  if (existing) return duplicate(existing);

  try {
    const recommendation = await prisma.recommendation.create({
      data: { title, imageUrl, mal_id, authorId: userId, ownerId, ...details },
    });
    return NextResponse.json(recommendation, { status: 201 });
  } catch (error) {
    // Dos personas agregaron el mismo anime a la vez.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return duplicate(await findExisting());
    }
    throw error;
  }
}
