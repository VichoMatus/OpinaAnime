import ForumPage from "@/components/forum-page";
import Landing from "@/components/landing";
import { getActiveSession, requirePageSession } from "@/lib/session";

/** Inicio: la portada para quien llega sin sesión y el foro propio para el resto. */
export default async function Home() {
  if (!(await getActiveSession())) return <Landing />;
  const { user } = await requirePageSession();
  return <ForumPage owner={{ id: user.id, name: user.name ?? null, username: user.username }} viewer={user} />;
}
