import { NextResponse } from "next/server";
import { REPORT_DETAILS_MAX, isReportReason } from "@/lib/community";
import { canViewForum } from "@/lib/forum";
import { prisma } from "@/lib/prisma";
import { getActiveSession } from "@/lib/session";

/** Reportar un comentario al administrador del sitio. Cada persona puede hacerlo una vez por comentario. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getActiveSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 401 });

  const { id } = await params;
  const comment = await prisma.comment.findUnique({
    where: { id },
    select: { authorId: true, recommendation: { select: { ownerId: true } } },
  });
  if (!comment || !(await canViewForum(comment.recommendation.ownerId, session.user))) {
    return NextResponse.json({ error: "Comentario no encontrado." }, { status: 404 });
  }
  if (comment.authorId === session.user.id) {
    return NextResponse.json({ error: "No puedes reportar tu propio comentario." }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  if (!isReportReason(body?.reason)) {
    return NextResponse.json({ error: "Elige un motivo." }, { status: 400 });
  }
  const details = typeof body.details === "string" ? body.details.trim() : "";
  if (details.length > REPORT_DETAILS_MAX) {
    return NextResponse.json({ error: `El detalle no puede superar ${REPORT_DETAILS_MAX} caracteres.` }, { status: 400 });
  }

  const { count } = await prisma.report.createMany({
    data: { commentId: id, reporterId: session.user.id, reason: body.reason, details: details || null },
    skipDuplicates: true,
  });
  if (!count) return NextResponse.json({ error: "Ya habías reportado este comentario." }, { status: 409 });
  return NextResponse.json({ success: true }, { status: 201 });
}
