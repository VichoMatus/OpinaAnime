import { cannotDeleteReason, validateUserUpdate } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { getActiveSession } from "@/lib/session";
import { NextResponse } from "next/server";

async function requireAdmin() {
  const session = await getActiveSession();
  if (!session) return { error: NextResponse.json({ error: "No autorizado." }, { status: 401 }) };
  if (session.user.role !== "ADMIN") {
    return { error: NextResponse.json({ error: "Solo el administrador puede hacer esto." }, { status: 403 }) };
  }
  return { session };
}

/** Editar nombre, cambiar rol o suspender / reactivar una cuenta. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await params;
  const target = await prisma.user.findUnique({ where: { id }, select: { id: true, email: true } });
  if (!target) return NextResponse.json({ error: "Ese usuario ya no existe." }, { status: 404 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Solicitud no válida." }, { status: 400 });
  }

  const result = validateUserUpdate(body, target, auth.session.user.id);
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: 400 });

  const { name, role, banned } = result.update;
  const user = await prisma.user.update({
    where: { id },
    data: {
      ...(name !== undefined && { name }),
      ...(role !== undefined && { role }),
      ...(banned !== undefined && { bannedAt: banned ? new Date() : null }),
    },
    select: { id: true, name: true, email: true, role: true, bannedAt: true },
  });

  return NextResponse.json(user);
}

/** Eliminar una cuenta junto con sus recomendaciones, comentarios y votos. */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await params;
  const target = await prisma.user.findUnique({ where: { id }, select: { id: true, email: true } });
  if (!target) return NextResponse.json({ error: "Ese usuario ya no existe." }, { status: 404 });

  const reason = cannotDeleteReason(target, auth.session.user.id);
  if (reason) return NextResponse.json({ error: reason }, { status: 400 });

  await prisma.user.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
