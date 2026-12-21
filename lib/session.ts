import { authOptions } from "@/auth";
import { isOwnerEmail } from "@/lib/admin";
import { publicName } from "@/lib/community";
import { prisma } from "@/lib/prisma";
import { getServerSession, type Session } from "next-auth";
import { redirect } from "next/navigation";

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
    select: { id: true, name: true, username: true, email: true, role: true, bannedAt: true },
  });
  if (!user || user.bannedAt) return null;

  return {
    ...session,
    user: {
      ...session.user,
      id: user.id,
      name: publicName(user),
      username: user.username,
      email: user.email,
      role: user.role === "ADMIN" || isOwnerEmail(user.email) ? "ADMIN" : "USER",
    },
  };
}

/**
 * Para páginas: exige sesión y nombre de usuario elegido. Si falta algo, manda a /login
 * o a la bienvenida y vuelve a `path` al terminar.
 */
export async function requirePageSession(path = "/") {
  const session = await getActiveSession();
  const next = encodeURIComponent(path);
  if (!session) redirect(path === "/" ? "/login" : `/login?callbackUrl=${next}`);
  if (!session.user.username) redirect(path === "/" ? "/bienvenida" : `/bienvenida?next=${next}`);
  return { ...session, user: { ...session.user, username: session.user.username } };
}
