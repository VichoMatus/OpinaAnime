import Link from "next/link";
import { redirect } from "next/navigation";
import JoinForum from "@/components/join-forum";
import { publicName } from "@/lib/community";
import { prisma } from "@/lib/prisma";
import { requirePageSession } from "@/lib/session";

export const metadata = { title: "Invitación — OpinaAnime" };

export default async function JoinPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const session = await requirePageSession(`/unirse/${code}`);

  const owner = await prisma.user.findUnique({
    where: { inviteCode: code },
    select: { id: true, name: true, username: true, bannedAt: true },
  });
  if (owner?.id === session.user.id) redirect(`/foro/${session.user.username}`);
  const valid = owner?.username && !owner.bannedAt;

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10 text-fg">
      <div className="card w-full max-w-md p-6 text-center shadow-elevated sm:p-8">
        {valid ? (
          <JoinForum code={code} forumName={publicName(owner)} />
        ) : (
          <>
            <h1 className="text-2xl font-extrabold tracking-tight">Este link ya no sirve</h1>
            <p className="mt-2 text-sm text-fg-muted sm:text-base">
              Puede que esté mal copiado o que el dueño del foro haya generado uno nuevo. Pídele el link actual.
            </p>
            <Link href="/" className="btn btn-primary mt-6">
              Ir a mi foro
            </Link>
          </>
        )}
      </div>
    </main>
  );
}
