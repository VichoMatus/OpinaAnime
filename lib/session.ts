import { authOptions } from "@/auth";
import { isOwnerEmail } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { getServerSession, type Session } from "next-auth";

/**
 * Sesión validada contra la base de datos en cada request: si el usuario fue eliminado
 * o suspendido devuelve null, y el rol se lee de la BD (los cambios desde el panel
 * se aplican al instante, sin esperar a que la persona vuelva a iniciar sesión).
 */
export async function getActiveSession(): Promise<Session | null> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, email: true, role: true, bannedAt: true },
  });
  if (!user || user.bannedAt) return null;

  return {
    ...session,
    user: {
      ...session.user,
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role === "ADMIN" || isOwnerEmail(user.email) ? "ADMIN" : "USER",
    },
  };
}
