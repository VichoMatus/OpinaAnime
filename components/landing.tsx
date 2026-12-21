import Link from "next/link";
import { googleEnabled } from "@/auth";
import Avatar from "@/components/avatar";
import GoogleButton from "@/components/google-button";
import LandingTierDemo from "@/components/landing-tier-demo";
import { getTierBadgeStyle } from "@/lib/tier-styles";

const STEPS = [
  { title: "Entra con Google", text: "Sin formularios ni contraseñas nuevas." },
  { title: "Elige tu nombre", text: "Es lo que verán los demás y la dirección de tu foro." },
  { title: "Agrega lo que ya viste", text: "Uno a uno, con su tier y su nota. También puedes dejarlo para después." },
  { title: "Comparte tu link", text: "Quien lo abra entra a tu foro y ya puede recomendarte." },
];

function CreateForum() {
  return (
    <div className="w-full max-w-xs">
      {googleEnabled ? (
        <GoogleButton label="Crear mi foro con Google" />
      ) : (
        <Link href="/login" className="btn btn-primary w-full">
          Crear mi foro
        </Link>
      )}
    </div>
  );
}

/** Portada pública: lo que ve quien llega sin sesión. */
export default function Landing() {
  return (
    <div className="min-h-screen text-fg">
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
        <section className="mx-auto grid max-w-7xl items-center gap-12 px-4 pb-20 pt-8 sm:px-6 sm:pb-28 sm:pt-14 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
          <div>
            <h1 className="text-[2.75rem] font-extrabold leading-[1.02] tracking-tight sm:text-7xl">
              Crea tu propio foro de anime
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-fg-muted sm:text-xl">
              Tus amigos te recomiendan series. Tú les pones nota, escribes qué te parecieron y armas tu Tier List.
            </p>
            <div className="mt-8">
              <CreateForum />
            </div>
          </div>
          <LandingTierDemo />
        </section>

        <section className="border-y border-border bg-surface">
          <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[1fr_1.25fr] lg:gap-20">
            <div>
              <h2 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
                Que te convenzan de verla
              </h2>
              <p className="mt-4 max-w-md text-base leading-relaxed text-fg-muted sm:text-lg">
                Quien te recomienda un anime tiene que contarte por qué. El resto vota y comenta. Cuando lo terminas, respondes
                con tu nota y tu reseña.
              </p>
            </div>

            <figure>
              <div className="flex gap-4 sm:gap-6">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="https://cdn.myanimelist.net/images/anime/1015/138006.jpg"
                  alt="Portada de Sousou no Frieren"
                  className="h-40 w-28 shrink-0 rounded-2xl object-cover shadow-elevated sm:h-72 sm:w-48"
                />
                <div className="min-w-0 space-y-5 self-center">
                  <div className="flex gap-3">
                    <Avatar label="mika" size="sm" />
                    <p className="text-sm leading-relaxed sm:text-base">
                      <strong className="block">mika te recomienda Frieren</strong>
                      Empieza donde otras historias terminan: ya vencieron al rey demonio. Dale tres capítulos.
                    </p>
                  </div>
                  <div className="flex gap-3">
                    <Avatar label="tú" size="sm" />
                    <div className="text-sm leading-relaxed sm:text-base">
                      <strong className="block">Tu reseña</strong>
                      Me bastó con uno. Tenías razón.
                      <span className="mt-2 flex items-center gap-2 font-bold">
                        <span style={getTierBadgeStyle("S")} className="rounded-lg px-2.5 py-1 text-sm">
                          Tier S
                        </span>
                        10/10
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              <figcaption className="mt-4 text-xs text-fg-subtle">Ejemplo de una recomendación en un foro.</figcaption>
            </figure>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24">
          <h2 className="max-w-2xl text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
            Solo entra quien tú invitas
          </h2>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-fg-muted sm:text-lg">
            Tu foro no es público. Tiene un link que puedes cambiar cuando quieras, y también puedes estar en los foros de tus
            amigos. Tu correo no se muestra a los demás miembros.
          </p>

          <h3 className="mt-16 text-xl font-extrabold tracking-tight sm:text-2xl">Cómo empezar</h3>
          <ol className="mt-6 grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, index) => (
              <li key={step.title} className="flex gap-4 lg:block">
                <span aria-hidden="true" className="text-brand font-display text-4xl font-extrabold leading-none">
                  {index + 1}
                </span>
                <div className="lg:mt-3">
                  <h4 className="text-base font-bold">{step.title}</h4>
                  <p className="mt-1 text-sm leading-relaxed text-fg-muted">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-10">
            <CreateForum />
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-7xl justify-between px-4 py-6 text-sm text-fg-muted sm:px-6">
          <span>OpinaAnime</span>
          <Link href="/privacidad" className="underline underline-offset-4 hover:text-fg">
            Privacidad
          </Link>
        </div>
      </footer>
    </div>
  );
}
