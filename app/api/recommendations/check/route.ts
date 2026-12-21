import { NextResponse } from "next/server";
import { canViewForum } from "@/lib/forum";
import { prisma } from "@/lib/prisma";
import { getActiveSession } from "@/lib/session";

/** Indica si un anime ya está en un foro (por defecto, el propio). */
export async function GET(request: Request) {
  const session = await getActiveSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const ownerId = searchParams.get("forumId") || session.user.id;
  const mal_id = parseInt(searchParams.get("mal_id") ?? "", 10) || null;
  const title = searchParams.get("title")?.trim();

  if (!mal_id && !title) {
    return NextResponse.json({ error: "Se requiere parámetro mal_id o title." }, { status: 400 });
  }
  if (!(await canViewForum(ownerId, session.user))) {
    return NextResponse.json({ error: "Foro no encontrado." }, { status: 404 });
  }

  const existing = await prisma.recommendation.findFirst({
    where: {
      ownerId,
      OR: [
        ...(mal_id ? [{ mal_id }] : []),
        ...(title ? [{ title: { equals: title, mode: "insensitive" as const } }] : []),
      ],
    },
    select: { id: true, title: true },
  });

  return NextResponse.json(
    existing ? { exists: true, recommendationId: existing.id, title: existing.title } : { exists: false }
  );
}
