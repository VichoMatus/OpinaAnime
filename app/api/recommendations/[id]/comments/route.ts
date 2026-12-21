import { prisma } from "@/lib/prisma";
import { COMMENT_MAX } from "@/lib/community";
import { publicUserSelect, requireRecommendation, toPublicUser } from "@/lib/forum";
import { isAllowedGifUrl } from "@/lib/gifs";
import { NextResponse } from "next/server";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const access = await requireRecommendation(id);
  if (access.error) return access.error;

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Solicitud no válida." }, { status: 400 });
  }
  const text = String(body.body ?? "").trim();
  const rawParentId = typeof body.parentId === "string" && body.parentId ? body.parentId : null;

  const rawGif = body.gifUrl;
  if (rawGif != null && rawGif !== "" && !isAllowedGifUrl(rawGif)) {
    return NextResponse.json({ error: "Ese GIF no es válido." }, { status: 400 });
  }
  const gifUrl = isAllowedGifUrl(rawGif) ? rawGif : null;

  if (!text && !gifUrl) {
    return NextResponse.json({ error: "Escribe una opinión o elige un GIF." }, { status: 400 });
  }
  if (text.length > COMMENT_MAX) {
    return NextResponse.json(
      { error: `Tu mensaje es demasiado largo (máximo ${COMMENT_MAX} caracteres).` },
      { status: 400 }
    );
  }

  // Las respuestas se agrupan bajo el comentario principal (un solo nivel).
  let parentId: string | null = null;
  if (rawParentId) {
    const parent = await prisma.comment.findUnique({
      where: { id: rawParentId },
      select: { id: true, parentId: true, recommendationId: true },
    });
    if (!parent || parent.recommendationId !== id) {
      return NextResponse.json(
        { error: "El comentario al que respondes ya no existe." },
        { status: 404 }
      );
    }
    parentId = parent.parentId ?? parent.id;
  }

  const comment = await prisma.comment.create({
    data: {
      body: text,
      gifUrl,
      authorId: access.user.id,
      recommendationId: id,
      parentId,
    },
    include: {
      author: { select: publicUserSelect },
    },
  });

  return NextResponse.json({ ...comment, author: toPublicUser(comment.author) }, { status: 201 });
}
