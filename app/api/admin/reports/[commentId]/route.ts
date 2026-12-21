import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActiveSession } from "@/lib/session";

/** Descartar los reportes de un comentario: el comentario se queda. */
export async function DELETE(_request: Request, { params }: { params: Promise<{ commentId: string }> }) {
  const session = await getActiveSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  if (session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Solo el administrador puede hacer esto." }, { status: 403 });
  }
  const { commentId } = await params;
  // Se marcan en vez de borrarse para que la misma persona no pueda volver a reportarlo.
  await prisma.report.updateMany({ where: { commentId, resolvedAt: null }, data: { resolvedAt: new Date() } });
  return NextResponse.json({ success: true });
}
