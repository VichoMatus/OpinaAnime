import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActiveSession } from "@/lib/session";

/** Entra al foro de un link de invitación. Repetirlo no hace nada. */
export async function POST(request: Request) {
  const session = await getActiveSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const code = typeof body?.code === "string" ? body.code : "";
  const owner = code
    ? await prisma.user.findUnique({
        where: { inviteCode: code },
        select: { id: true, username: true, bannedAt: true },
      })
    : null;
  if (!owner?.username || owner.bannedAt) {
    return NextResponse.json({ error: "Este link de invitación ya no sirve. Pide uno nuevo." }, { status: 404 });
  }

  if (owner.id !== session.user.id) {
    // ON CONFLICT DO NOTHING: aguanta dos peticiones simultáneas (el upsert de Prisma no).
    await prisma.membership.createMany({
      data: { ownerId: owner.id, memberId: session.user.id },
      skipDuplicates: true,
    });
  }
  return NextResponse.json({ username: owner.username });
}
