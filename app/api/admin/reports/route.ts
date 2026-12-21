import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActiveSession } from "@/lib/session";

/** Cuántos comentarios tienen reportes sin revisar (aviso de la cabecera del admin). */
export async function GET() {
  const session = await getActiveSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  if (session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Solo el administrador puede hacer esto." }, { status: 403 });
  }
  const pending = await prisma.comment.count({ where: { reports: { some: { resolvedAt: null } } } });
  return NextResponse.json({ pending });
}
