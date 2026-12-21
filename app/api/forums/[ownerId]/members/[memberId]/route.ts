import { NextResponse } from "next/server";
import { newInviteCode } from "@/lib/forum";
import { prisma } from "@/lib/prisma";
import { getActiveSession } from "@/lib/session";

/**
 * Salir de un foro (el propio miembro) o expulsar a alguien (el dueño o un admin del sitio).
 * Al expulsar se renueva el link: si no, la persona volvería a entrar con el mismo.
 */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ ownerId: string; memberId: string }> }
) {
  const session = await getActiveSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 401 });

  const { ownerId, memberId } = await params;
  const isLeaving = session.user.id === memberId;
  const canExpel = session.user.id === ownerId || session.user.role === "ADMIN";
  if (!isLeaving && !canExpel) {
    return NextResponse.json({ error: "No tienes permiso para hacer esto." }, { status: 403 });
  }

  const remove = prisma.membership.deleteMany({ where: { ownerId, memberId } });
  if (isLeaving) {
    await remove;
    return NextResponse.json({ success: true });
  }
  const inviteCode = newInviteCode();
  await prisma.$transaction([remove, prisma.user.update({ where: { id: ownerId }, data: { inviteCode } })]);
  return NextResponse.json({ success: true, inviteCode });
}
