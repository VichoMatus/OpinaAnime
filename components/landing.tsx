import Link from "next/link";
import { googleEnabled } from "@/auth";
import Avatar from "@/components/avatar";
import GoogleButton from "@/components/google-button";
import { ThumbsDownIcon } from "@/components/icons";
import LandingAnswer from "@/components/landing-answer";
import LandingHero from "@/components/landing-hero";
import LandingTierDemo from "@/components/landing-tier-demo";
import SiteFooter from "@/components/site-footer";
import { COVERS } from "@/lib/landing-covers";

const WALL = Object.values(COVERS);

const DEBATE = [
  { author: "luna", text: "¿Cómo que no has visto Death Note? Eso no puede seguir así." },
  { author: "diego", text: "La primera mitad es perfecta. La segunda la discutimos cuando llegues.", side: true },
  { author: "mika", text: "A mí me aburrió desde que cambian al rival. Se vuelve puro discurso.", dislike: true },
  { author: "luna", text: "Mika, te vamos a sacar del foro.", side: true },
];

/** Fila de portadas que avanza despacio; con movimiento reducido queda quieta. */
function CoverWall() {
  return (
    <div aria-hidden="true" className="overflow-hidden py-4">
      <div className="cover-wall flex w-max">
        {[...WALL, ...WALL].map((anime, index) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={index}
            src={anime.image}
            alt=""
            loading="lazy"
            className={`mr-3 h-40 w-28 shrink-0 rounded-xl object-cover shadow-card sm:mr-4 sm:h-56 sm:w-40 ${index % 2 ? "translate-y-3" : "-translate-y-1"}`}
          />
        ))}
      </div>
    </div>
  );
}

/** Portada pública: lo que ve quien llega sin sesión. */
export default function Landing() {
  return (
    <div className="min-h-screen overflow-x-clip text-fg">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
        <span className="flex items-center gap-2.5 font-display text-lg font-extrabold tracking-tight">
          <span aria-hidden="true" className="bg-brand flex h-9 w-9 items-center justify-center rounded-xl text-sm text-white">
            OA
          </span>
          OpinaAnime
        </span>
        <Link href="/login" className="btn btn-secondary min-h-10 px-4 py-2 text-sm">
          Iniciar sesión
        </Link>
      </header>

      <main>
        <LandingHero googleEnabled={googleEnabled} />
        <CoverWall />

        {/* El debate */}
        <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-20 sm:px-6 sm:py-28 lg:grid-cols-[1.2fr_1fr] lg:gap-20">
          <div className="flex items-start gap-4 max-lg:order-2 sm:gap-8">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={COVERS.deathnote.image}
              alt="Portada de Death Note"
              className="hidden h-72 w-48 shrink-0 -rotate-3 rounded-2xl object-cover shadow-modal sm:block"
            />
            <ul className="min-w-0 flex-1 space-y-3">
              {DEBATE.map((message, index) => (
                <li key={index} className={`flex items-end gap-2.5 ${message.side ? "pl-8 sm:pl-12" : "pr-4 sm:pr-8"}`}>
                  <Avatar label={message.author} size="sm" />
                  <div className={`min-w-0 rounded-2xl rounded-bl-md px-4 py-3 text-sm leading-relaxed sm:text-base ${message.side ? "bg-primary-soft" : "border border-border bg-surface"}`}>
                    <strong>{message.author}</strong>
                    {message.dislike && (
                      <span className="ml-2 inline-flex items-center gap-1 rounded-md border border-danger-border bg-danger-soft px-1.5 text-xs font-semibold text-danger">
                        <ThumbsDownIcon className="h-3 w-3" />
                        No le gustó
                      </span>
                    )}
                    <p>{message.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">Cada anime abre un debate</h2>
            <p className="mt-4 max-w-md text-base leading-relaxed text-fg-muted sm:text-lg">
              Comentarios, respuestas, GIFs y votos. Quien recomienda tiene que decir por qué, y quien marca &quot;No me
              gusta&quot; también.
            </p>
          </div>
        </section>

        {/* La respuesta del dueño */}
        <section className="border-y border-border bg-surface">
          <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-20 sm:px-6 sm:py-28 lg:grid-cols-[1fr_1.2fr] lg:gap-20">
            <div>
              <h2 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">Tú tienes la última palabra</h2>
              <p className="mt-4 max-w-md text-base leading-relaxed text-fg-muted sm:text-lg">
                Elige qué vas a ver y mantén al grupo al tanto. Al terminar, les respondes con tu nota y tu reseña.
              </p>
            </div>
            <LandingAnswer />
          </div>
        </section>

        {/* La invitación */}
        <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-28">
          <h2 className="max-w-3xl text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
            Manda el link al grupo y ya están dentro
          </h2>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-fg-muted sm:text-lg">
            Tu foro es privado: solo entra quien recibe tu invitación. Y tus amigos tienen el suyo, así que tú también puedes
            recomendarles.
          </p>
          <div aria-hidden="true" className="mt-10 grid items-center gap-6 md:grid-cols-[1fr_auto_1fr]">
            <div className="rounded-3xl rounded-br-md bg-brand p-5 text-white shadow-elevated sm:p-6">
              <p className="text-base font-semibold sm:text-lg">Hice mi foro de anime. Entren y recomiéndenme algo 👇</p>
              <p className="mt-3 truncate rounded-xl bg-white/20 px-4 py-2.5 text-sm font-semibold">opinaanime/unirse/tu-link</p>
            </div>
            <svg viewBox="0 0 80 40" className="mx-auto h-10 w-20 rotate-90 text-primary md:rotate-0" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 28C22 6 48 6 70 20" strokeDasharray="1 9" />
              <path d="m60 8 12 13-16 7" />
            </svg>
            <ul className="space-y-3">
              {["nico", "luna", "diego"].map((name, index) => (
                <li key={name} className="flex items-center gap-3 rounded-2xl border border-border bg-surface px-4 py-3" style={{ marginLeft: `${index * 1.25}rem` }}>
                  <Avatar label={name} size="sm" />
                  <span className="text-sm sm:text-base">
                    <strong>{name}</strong> entró a tu foro
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Tier List: un extra, no el centro */}
        <section className="border-t border-border bg-surface-subtle">
          <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1fr_1.1fr] lg:gap-20">
            <div>
              <h2 className="text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">Y lo que ya viste, ordénalo</h2>
              <p className="mt-3 max-w-md text-base leading-relaxed text-fg-muted">
                Tu foro incluye una Tier List con todo lo que terminas. Prueba con estos.
              </p>
            </div>
            <LandingTierDemo />
          </div>
        </section>

        {/* Cierre */}
        <section className="relative isolate overflow-hidden">
          <div aria-hidden="true" className="absolute inset-0 -z-10 grid grid-cols-4 gap-2 opacity-60 blur-[1px] sm:grid-cols-8">
            {WALL.map((anime) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={anime.title} src={anime.image} alt="" loading="lazy" className="h-full w-full object-cover" />
            ))}
          </div>
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,var(--bg)_35%,transparent_90%)]" />
          <div className="mx-auto flex max-w-3xl flex-col items-center px-4 py-24 text-center sm:py-32">
            <h2 className="text-4xl font-extrabold leading-tight tracking-tight sm:text-6xl">¿Qué te van a recomendar primero?</h2>
            <p className="mt-4 text-base sm:text-lg">Entra con Google, elige tu nombre y manda el link. Es gratis.</p>
            <div className="mt-8 w-full max-w-xs">
              {googleEnabled ? (
                <GoogleButton label="Crear mi foro con Google" />
              ) : (
                <Link href="/login" className="btn btn-primary w-full">
                  Crear mi foro
                </Link>
              )}
            </div>
          </div>
        </section>
      </main>

      <SiteFooter flush note="Los foros y mensajes de esta página son ejemplos." />
    </div>
  );
}
