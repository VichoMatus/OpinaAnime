import Link from "next/link";
import Avatar from "@/components/avatar";
import SiteFooter from "@/components/site-footer";
import SiteHeader from "@/components/site-header";
import { listForums, listOtherForums, type ForumLink } from "@/lib/forum";
import { requirePageSession } from "@/lib/session";

export const metadata = { title: "Foros — OpinaAnime" };

function ForumList({ forums }: { forums: ForumLink[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {forums.map((forum) => (
        <li key={forum.username}>
          <Link
            href={forum.isOwn ? "/" : `/foro/${forum.username}`}
            className="card flex h-full items-center gap-4 p-5 transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-ring"
          >
            <Avatar label={forum.name} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-lg font-extrabold">{forum.name}</span>
              <span className="block text-sm text-fg-muted">
                {forum.animes} {forum.animes === 1 ? "anime" : "animes"}
                {forum.isOwn && " · tú lo administras"}
              </span>
            </span>
            <span aria-hidden="true" className="flex shrink-0">
              {forum.covers.map((cover) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={cover}
                  src={cover}
                  alt=""
                  loading="lazy"
                  className="-ml-4 h-16 w-11 rounded-md border-2 border-surface bg-surface-subtle object-cover"
                />
              ))}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Todos los foros que puede ver la persona; el admin del sitio ve también los demás. */
export default async function ForumsPage() {
  const { user } = await requirePageSession("/foros");
  const isAdmin = user.role === "ADMIN";
  const [forums, publicForums, allOthers] = await Promise.all([
    listForums(user.id),
    listOtherForums(user.id, true),
    isAdmin ? listOtherForums(user.id) : [],
  ]);
  const own = forums.filter((f) => f.isOwn);
  const joined = forums.filter((f) => !f.isOwn);
  const others = allOthers.filter((f) => !publicForums.some((p) => p.id === f.id));

  return (
    <div className="flex min-h-screen flex-col text-fg">
      <SiteHeader user={user} />
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-10 px-4 py-8 sm:px-6 sm:py-10">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Foros</h1>

        <section>
          <h2 className="mb-4 text-lg font-extrabold">Mi foro</h2>
          <ForumList forums={own} />
        </section>

        <section>
          <h2 className="mb-4 text-lg font-extrabold">Foros de mis amigos ({joined.length})</h2>
          {joined.length > 0 ? (
            <ForumList forums={joined} />
          ) : (
            <p className="text-fg-muted">Cuando abras el link de invitación de un amigo, su foro aparecerá aquí.</p>
          )}
        </section>

        <section>
          <h2 className="text-lg font-extrabold">Foros públicos ({publicForums.length})</h2>
          <p className="mb-4 mt-1 text-sm text-fg-muted">
            Puedes leerlos sin invitación; para comentar, votar o recomendar hace falta el link de su dueño.
          </p>
          {publicForums.length > 0 ? (
            <ForumList forums={publicForums} />
          ) : (
            <p className="text-fg-muted">Todavía no hay otros foros públicos. Puedes abrir el tuyo en Ajustes.</p>
          )}
        </section>

        {isAdmin && (
          <section>
            <h2 className="mb-4 text-lg font-extrabold">Los demás foros del sitio ({others.length})</h2>
            {others.length > 0 ? (
              <ForumList forums={others} />
            ) : (
              <p className="text-fg-muted">No hay más foros por ahora.</p>
            )}
          </section>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
