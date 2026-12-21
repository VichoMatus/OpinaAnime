import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { normalizeUsername, validateUsername } from "@/lib/community";
import { newInviteCode } from "@/lib/forum";
import { prisma } from "@/lib/prisma";
import { getActiveSession } from "@/lib/session";

/** Elegir (o cambiar) el nombre de usuario. La primera vez también crea el link de invitación. */
export async function PATCH(request: Request) {
  const session = await getActiveSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const username = normalizeUsername(body?.username);
  const error = validateUsername(username);
  if (error) return NextResponse.json({ error }, { status: 400 });
  const isNew = !session.user.username;
  if (isNew && body?.acceptTerms !== true) {
    return NextResponse.json({ error: "Debes aceptar los términos y condiciones para crear tu foro." }, { status: 400 });
  }

  try {
    await prisma.$transaction([
      prisma.user.update({ where: { id: session.user.id }, data: { username, ...(isNew && { termsAcceptedAt: new Date() }) } }),
      prisma.user.updateMany({
        where: { id: session.user.id, inviteCode: null },
        data: { inviteCode: newInviteCode() },
      }),
    ]);
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return NextResponse.json({ error: "Ese nombre de usuario ya está ocupado." }, { status: 409 });
    }
    throw err;
  }
  return NextResponse.json({ username });
}
