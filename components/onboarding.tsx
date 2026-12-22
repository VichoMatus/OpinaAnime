"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AnimeSearch, { type CatalogAnime } from "@/components/anime-search";
import OwnAnimeForm, { type OwnAnime } from "@/components/own-anime-form";
import { STATUS_LABELS, USERNAME_MAX, normalizeUsername, validateUsername, type AnimeStatus } from "@/lib/community";
import { getTierBadgeClass, getTierBadgeStyle } from "@/lib/tier-styles";

interface OnboardingProps {
  /** null si todavía no elige nombre de usuario. */
  username: string | null;
  /** Ruta interna a la que se va al terminar. */
  next: string;
  /** Nombre propuesto desde la portada. */
  suggested?: string;
}

export default function Onboarding({ username: initialUsername, next, suggested = "" }: OnboardingProps) {
  const [username, setUsername] = useState(initialUsername);
  // Fijo desde la carga: guardar el nombre refresca la página y cambiaría la prop.
  const [isNew] = useState(!initialUsername);
  const router = useRouter();

  // Llegó desde "Crear mi foro" de la portada pero ya tenía uno: directo a su foro.
  // Se decide aquí y no en el servidor porque al guardar el nombre la página se refresca con la misma URL.
  useEffect(() => {
    if (!isNew && suggested) router.replace("/");
  }, [isNew, suggested, router]);

  return (
    <main className="flex min-h-screen flex-col items-center px-4 py-10 text-fg sm:px-6 sm:py-16">
      <div className="w-full max-w-xl">
        <div className="mb-6 flex items-center gap-3">
          <span
            aria-hidden="true"
            className="bg-brand flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl font-display text-lg font-extrabold text-primary-fg shadow-elevated"
          >
            OA
          </span>
          <p className="text-sm font-semibold text-fg-muted">
            {isNew ? `Paso ${username ? 2 : 1} de 2` : "OpinaAnime"}
          </p>
        </div>
        {username ? <AnimeStep next={next} /> : <UsernameStep next={next} suggested={suggested} onDone={setUsername} />}
      </div>
    </main>
  );
}

function UsernameStep({ next, suggested, onDone }: { next: string; suggested: string; onDone: (username: string) => void }) {
  const router = useRouter();
  const inputId = useId();
  const [value, setValue] = useState(suggested);
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const username = normalizeUsername(value);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const invalid = validateUsername(username);
    if (invalid) {
      setError(invalid);
      return;
    }
    if (!accepted) {
      setError("Marca la casilla para aceptar los términos y condiciones.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, acceptTerms: accepted }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "No pudimos guardar tu nombre de usuario.");
        return;
      }
      // Con invitación, entra ya al foro del amigo: así no se pierde si cierra la página en el paso 2.
      const code = next.match(/^\/unirse\/([\w-]+)/)?.[1];
      if (code) {
        await fetch("/api/forums/join", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code }),
        }).catch(() => null); // /unirse lo reintenta y muestra el error.
      }
      onDone(data.username);
      router.refresh();
    } catch {
      setError("Error de conexión. Inténtalo de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card p-6 shadow-elevated sm:p-8">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Elige tu nombre de usuario</h1>
      <p className="mt-2 text-sm leading-relaxed text-fg-muted sm:text-base">
        Es el nombre que verán los demás y la dirección de tu foro. Tu correo no se muestra a otros miembros.
      </p>

      <form onSubmit={submit} noValidate className="form-stack mt-6">
        <div className="form-field">
          <label htmlFor={inputId} className="form-label">
            Nombre de usuario
          </label>
          <input
            id={inputId}
            autoFocus
            required
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setError("");
            }}
            maxLength={USERNAME_MAX + 1}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            aria-invalid={Boolean(error)}
            aria-describedby={`${inputId}-hint${error ? ` ${inputId}-error` : ""}`}
            className="field"
          />
          <p id={`${inputId}-hint`} className="break-all text-xs text-fg-muted">
            Letras sin tilde, números y guion bajo. Tu foro será{" "}
            <strong className="text-fg">/foro/{username || "tu_nombre"}</strong>
          </p>
        </div>
        <div className="flex items-start gap-3 text-sm leading-relaxed text-fg-muted">
          <input
            id={`${inputId}-terms`}
            type="checkbox"
            required
            checked={accepted}
            onChange={(e) => {
              setAccepted(e.target.checked);
              setError("");
            }}
            className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
          />
          <label htmlFor={`${inputId}-terms`}>
            Tengo 14 años o más y acepto los{" "}
            <Link href="/terminos" target="_blank" className="font-semibold text-primary underline underline-offset-2">
              términos y condiciones
            </Link>
            , las{" "}
            <Link href="/normas" target="_blank" className="font-semibold text-primary underline underline-offset-2">
              normas
            </Link>{" "}
            y la{" "}
            <Link href="/privacidad" target="_blank" className="font-semibold text-primary underline underline-offset-2">
              política de privacidad
            </Link>
            .
          </label>
        </div>
        {error && (
          <p id={`${inputId}-error`} role="alert" className="form-error">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} className="btn btn-primary w-full">
          {busy ? "Guardando..." : "Crear mi foro"}
        </button>
      </form>
    </section>
  );
}

function AnimeStep({ next }: { next: string }) {
  const router = useRouter();
  const [selected, setSelected] = useState<CatalogAnime | null>(null);
  const [added, setAdded] = useState<OwnAnime[]>([]);
  const [notice, setNotice] = useState("");

  function finish() {
    router.push(next);
    router.refresh();
  }

  return (
    <section className="card overflow-visible p-6 shadow-elevated sm:p-8">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">¿Qué animes ya viste?</h1>
      <p className="mt-2 text-sm leading-relaxed text-fg-muted sm:text-base">
        Agrégalos uno a uno con su tier y su nota. Puedes dejarlo para después y seguir desde tu foro.
      </p>

      <div className="mt-6">
        {selected ? (
          <OwnAnimeForm
            key={selected.id}
            anime={selected}
            onAdded={(anime) => {
              setAdded((prev) => [anime, ...prev]);
              setSelected(null);
              setNotice(`"${anime.title}" ya está en tu foro.`);
            }}
            onCancel={() => setSelected(null)}
          />
        ) : (
          <AnimeSearch
            onSelectAnime={(anime) => {
              setNotice("");
              setSelected(anime);
            }}
            onDuplicate={(existing) => setNotice(`"${existing.title}" ya estaba en tu foro.`)}
          />
        )}
      </div>

      {notice && (
        <p role="status" className="form-notice mt-4">
          {notice}
        </p>
      )}

      {added.length > 0 && (
        <div className="mt-6">
          <h2 className="text-sm font-bold">Agregados ahora ({added.length})</h2>
          <ul className="mt-2 max-h-80 divide-y divide-border overflow-y-auto rounded-xl border border-border">
            {added.map((anime) => (
              <li key={anime.id} className="flex items-center gap-3 p-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={anime.imageUrl} alt="" className="h-14 w-10 shrink-0 rounded-md bg-surface-subtle object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{anime.title}</p>
                  <p className="text-xs text-fg-muted">
                    {STATUS_LABELS[anime.status as AnimeStatus] ?? anime.status}
                    {anime.score != null && ` · ${anime.score}/10`}
                  </p>
                </div>
                {anime.tier && (
                  <span
                    style={getTierBadgeStyle(anime.tier)}
                    className={`shrink-0 rounded-md border px-2.5 py-1 text-xs font-bold ${getTierBadgeClass(anime.tier)}`}
                  >
                    Tier {anime.tier}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-6 flex justify-end border-t border-border pt-5">
        <button type="button" onClick={finish} className={`btn ${added.length ? "btn-primary" : "btn-secondary"}`}>
          {added.length ? "Terminar" : "Saltar por ahora"}
        </button>
      </div>
    </section>
  );
}
