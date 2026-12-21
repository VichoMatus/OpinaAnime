import { NextResponse } from "next/server";
import { newInviteCode } from "@/lib/forum";
import { prisma } from "@/lib/prisma";
import { getActiveSession } from "@/lib/session";

/** Genera un link de invitación nuevo; el anterior deja de funcionar. */
export async function POST() {
  const session = await getActiveSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 401 });

  const inviteCode = newInviteCode();
  await prisma.user.update({ where: { id: session.user.id }, data: { inviteCode } });
  return NextResponse.json({ inviteCode });
}
