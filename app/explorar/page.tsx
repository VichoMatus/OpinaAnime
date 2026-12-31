import ExplorePanel from "@/components/explore-panel";
import SiteFooter from "@/components/site-footer";
import SiteHeader from "@/components/site-header";
import { listForums } from "@/lib/forum";
import { requirePageSession } from "@/lib/session";

export const metadata = { title: "Explorar — OpinaAnime" };

export default async function ExplorePage() {
  const { user } = await requirePageSession("/explorar");
  const friends = (await listForums(user.id)).filter((forum) => !forum.isOwn);

  return (
    <div className="flex min-h-screen flex-col text-fg">
      <SiteHeader user={user} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Explorar</h1>
        <p className="mb-6 mt-2 text-fg-muted">
          Reconoce por la portada los animes que ya viste y agrégalos a tu foro, o recomiéndaselos a un amigo.
        </p>
        <ExplorePanel friends={friends.map(({ id, name }) => ({ id, name }))} />
      </main>
      <SiteFooter />
    </div>
  );
}
