import { prisma } from "@/lib/prisma";
import { getActiveSession } from "@/lib/session";
import { NextResponse } from "next/server";
import { commentDeleteBlock } from "@/lib/community";
import { canParticipate } from "@/lib/forum";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getActiveSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  const { id } = await params;
  const comment = await prisma.comment.findUnique({
    where: { id },
    include: { recommendation: { select: { status: true, ownerId: true } } },
  });

  if (!comment || !(await canParticipate(comment.recommendation.ownerId, session.user))) {
    return NextResponse.json({ error: "Comentario no encontrado." }, { status: 404 });
  }

  const canModerate = session.user.role === "ADMIN" || comment.recommendation.ownerId === session.user.id;
  const isAuthor = comment.authorId === session.user.id;

  if (!canModerate && !isAuthor) {
    return NextResponse.json(
      { error: "No tienes permiso para eliminar este comentario." },
      { status: 403 }
    );
  }

  if (!canModerate) {
    const block = commentDeleteBlock(comment.recommendation.status);
    if (block) return NextResponse.json({ error: block }, { status: 403 });
  }

  await prisma.comment.delete({
    where: { id },
  });

  return NextResponse.json({
    success: true,
    message: "Comentario eliminado exitosamente.",
  });
}
