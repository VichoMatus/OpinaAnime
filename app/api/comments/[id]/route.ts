import { prisma } from "@/lib/prisma";
import { getActiveSession } from "@/lib/session";
import { NextResponse } from "next/server";
import { commentDeleteBlock } from "@/lib/community";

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
    include: { recommendation: { select: { status: true } } },
  });

  if (!comment) {
    return NextResponse.json({ error: "Comentario no encontrado." }, { status: 404 });
  }

  const isAdmin = session.user.role === "ADMIN";
  const isAuthor = comment.authorId === session.user.id;

  if (!isAdmin && !isAuthor) {
    return NextResponse.json(
      { error: "No tienes permiso para eliminar este comentario." },
      { status: 403 }
    );
  }

  if (!isAdmin) {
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
