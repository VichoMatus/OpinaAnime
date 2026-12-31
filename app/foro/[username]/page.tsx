import Link from "next/link";
import ForumPage from "@/components/forum-page";
import SiteHeader from "@/components/site-header";
import { normalizeUsername } from "@/lib/community";
import { canViewForum, publicUserSelect } from "@/lib/forum";
import { prisma } from "@/lib/prisma";
import { requirePageSession } from "@/lib/session";

export default async function ForumByUsername({ params }: { params: Promise<{ username: string }> }) {
  const username = normalizeUsername((await params).username);
  const { user } = await requirePageSession(`/foro/${encodeURIComponent(username)}`);

  const owner = await prisma.user.findUnique({ where: { username }, select: publicUserSelect });
  if (owner && (await canViewForum(owner.id, user))) return <ForumPage owner={owner} viewer={user} />;

  // Mismo mensaje exista o no el foro.
  return (
    <div className="min-h-screen text-fg">
      <SiteHeader user={user} />
      <main className="mx-auto max-w-lg px-4 py-16">
        <div className="card p-8 text-center">
          <h1 className="text-2xl font-extrabold tracking-tight">Este foro es privado</h1>
          <p className="mt-2 text-sm leading-relaxed text-fg-muted">
            Su dueño no lo hizo público, así que solo entran las personas invitadas. Pídele el link de invitación.
          </p>
          <Link href="/" className="btn btn-primary mt-6">
            Ir a mi foro
          </Link>
        </div>
      </main>
    </div>
  );
}
