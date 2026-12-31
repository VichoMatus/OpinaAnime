"use client";

import { useEffect, useId, useRef, useState } from "react";
import { SearchIcon } from "@/components/icons";
import RecommendForm, { addToForum } from "@/components/recommend-form";
import {
  BROWSE_GENRES,
  BROWSE_KINDS,
  BROWSE_SEARCH_MAX,
  findSameAnime,
  type AnimeKey,
  type BrowseAnime,
} from "@/lib/anilist-browse";

interface Friend {
  id: string;
  name: string;
}

const NO_FILTERS = { q: "", genre: "", kind: "", page: 1, attempt: 0 };

/** Explorar animes por portada y agregarlos sin escribir su nombre. */
export default function ExplorePanel({ friends, ownAnimes }: { friends: Friend[]; ownAnimes: AnimeKey[] }) {
  // Vive aquí y no en la tarjeta: al filtrar, las tarjetas se desmontan.
  const [owned, setOwned] = useState(ownAnimes);
  const [filters, setFilters] = useState(NO_FILTERS);
  const [items, setItems] = useState<BrowseAnime[]>([]);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [recommending, setRecommending] = useState<BrowseAnime | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const { q, genre, kind, page } = filters;
    setLoading(true);
    setError("");

    const timer = setTimeout(
      async () => {
        try {
          const params = new URLSearchParams({ page: String(page) });
          if (q.trim()) params.set("q", q.trim());
          if (genre) params.set("genre", genre);
          if (kind) params.set("kind", kind);
          const res = await fetch(`/api/catalog/browse?${params}`, { signal: controller.signal });
          const data = await res.json().catch(() => ({}));
          if (controller.signal.aborted) return;
          if (!res.ok) throw new Error(data.error || "No pudimos cargar los animes.");

          const results: BrowseAnime[] = data.results;
          setItems((prev) => {
            if (page === 1) return results;
            // El orden de popularidad puede moverse entre páginas y repetir alguno.
            const shown = new Set(prev.map((anime) => anime.externalId));
            return [...prev, ...results.filter((anime) => !shown.has(anime.externalId))];
          });
          setHasNextPage(data.hasNextPage);
        } catch (err) {
          if (controller.signal.aborted) return;
          if (page === 1) setItems([]);
          setHasNextPage(false);
          setError(err instanceof Error && !(err instanceof TypeError) ? err.message : "Error de conexión. Inténtalo de nuevo.");
        }
        setLoading(false);
      },
      q ? 350 : 0
    );

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [filters]);

  function filterBy(change: Partial<typeof NO_FILTERS>) {
    setFilters((prev) => ({ ...prev, ...change, page: 1 }));
  }

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div className="relative">
          <input
            type="search"
            value={filters.q}
            onChange={(e) => filterBy({ q: e.target.value })}
            maxLength={BROWSE_SEARCH_MAX}
            placeholder="Buscar por nombre..."
            aria-label="Buscar anime por nombre"
            className="field pl-10"
          />
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-subtle">
            <SearchIcon className="h-4 w-4" />
          </span>
        </div>

        <div role="group" aria-label="Filtros" className="flex flex-wrap gap-2">
          {BROWSE_KINDS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={filters.kind === value}
              onClick={() => filterBy({ kind: filters.kind === value ? "" : value })}
              className="chip"
            >
              {label}
            </button>
          ))}
          {BROWSE_GENRES.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={filters.genre === value}
              onClick={() => filterBy({ genre: filters.genre === value ? "" : value })}
              className="chip"
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <ul
        aria-busy={loading}
        className={`grid grid-cols-2 gap-4 transition-opacity sm:grid-cols-3 lg:grid-cols-5 ${
          loading && filters.page === 1 ? "opacity-50" : ""
        }`}
      >
        {items.map((anime) => (
          <ExploreCard
            key={anime.externalId}
            anime={anime}
            owned={!!findSameAnime(anime, owned)}
            onOwned={() => setOwned((prev) => [...prev, anime])}
            onRecommend={() => setRecommending(anime)}
          />
        ))}
      </ul>

      {/* Las temporadas siguientes se descartan: una página puede quedar vacía y haber más. */}
      {!loading && !error && items.length === 0 && hasNextPage && (
        <p role="status" className="text-center text-sm text-fg-muted">
          Hasta aquí solo salieron temporadas siguientes. Carga más para seguir buscando.
        </p>
      )}

      {!loading && !error && items.length === 0 && !hasNextPage && (
        <div className="card p-10 text-center">
          <p className="font-bold">No encontramos animes con esa búsqueda.</p>
          <button type="button" onClick={() => setFilters(NO_FILTERS)} className="btn btn-secondary mt-4 text-sm">
            Quitar búsqueda y filtros
          </button>
        </div>
      )}

      {error && (
        <div role="alert" className="form-error items-center justify-between">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setFilters((prev) => ({ ...prev, attempt: prev.attempt + 1 }))}
            className="shrink-0 text-xs font-semibold underline"
          >
            Reintentar
          </button>
        </div>
      )}

      <div className="text-center">
        {loading ? (
          <p role="status" className="text-sm text-fg-muted">
            Cargando animes...
          </p>
        ) : (
          hasNextPage && (
            <button
              type="button"
              onClick={() => setFilters((prev) => ({ ...prev, page: prev.page + 1 }))}
              className="btn btn-secondary"
            >
              Cargar más
            </button>
          )
        )}
      </div>

      {recommending && (
        <RecommendDialog anime={recommending} friends={friends} onClose={() => setRecommending(null)} />
      )}
    </div>
  );
}

interface ExploreCardProps {
  anime: BrowseAnime;
  /** Ya está en el foro propio. */
  owned: boolean;
  onOwned: () => void;
  onRecommend: () => void;
}

function ExploreCard({ anime, owned, onOwned, onRecommend }: ExploreCardProps) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function add(status: "COMPLETED" | "PENDING") {
    setSaving(true);
    setError("");
    try {
      // Si ya estaba (null), también queda marcado.
      await addToForum(anime, { status });
      onOwned();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos agregar el anime.");
    }
    setSaving(false);
  }

  return (
    <li className="card flex flex-col overflow-hidden">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={anime.imageUrl} alt="" loading="lazy" className="aspect-[2/3] w-full bg-surface-subtle object-cover" />
      <div className="flex flex-1 flex-col gap-2 p-3">
        <h2 title={anime.title} className="line-clamp-2 text-sm font-bold leading-snug">
          {anime.title}
        </h2>
        <p className="text-xs text-fg-subtle">{[anime.type.replace("_", " "), anime.year].filter(Boolean).join(" • ")}</p>
        <div className="mt-auto space-y-2" aria-live="polite">
          {owned ? (
            <button type="button" disabled className="btn btn-primary min-h-9 w-full px-2 py-1.5 text-xs">
              Ya está en tu foro<span className="sr-only">: {anime.title}</span>
            </button>
          ) : (
            // Si no caben lado a lado en pantallas angostas, se apilan.
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => add("COMPLETED")}
                disabled={saving}
                className="btn btn-primary min-h-9 flex-1 whitespace-nowrap px-1.5 py-1.5 text-xs"
              >
                Ya lo vi<span className="sr-only">: {anime.title}</span>
              </button>
              <button
                type="button"
                onClick={() => add("PENDING")}
                disabled={saving}
                className="btn btn-secondary min-h-9 flex-1 whitespace-nowrap px-1.5 py-1.5 text-xs"
              >
                Lo veré<span className="sr-only">: {anime.title}</span>
              </button>
            </div>
          )}
          {error && <p className="text-xs text-danger">{error}</p>}
          <button type="button" onClick={onRecommend} className="btn btn-secondary min-h-9 w-full px-2 py-1.5 text-xs">
            Recomendar<span className="sr-only">: {anime.title}</span>
          </button>
        </div>
      </div>
    </li>
  );
}

function RecommendDialog({ anime, friends, onClose }: { anime: BrowseAnime; friends: Friend[]; onClose: () => void }) {
  const id = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [forumId, setForumId] = useState(friends.length === 1 ? friends[0].id : "");
  const [done, setDone] = useState("");

  useEffect(() => {
    if (!dialogRef.current?.open) dialogRef.current?.showModal();
  }, []);

  // Cerrar el diálogo dispara onClose y devuelve el foco al botón que lo abrió.
  const close = () => dialogRef.current?.close();

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby={`${id}-title`}
      className="card m-auto w-[calc(100%-2rem)] max-w-lg bg-surface-elevated p-5 text-fg backdrop:bg-overlay sm:p-6"
    >
      <h2 id={`${id}-title`} className="mb-4 text-lg font-extrabold">
        Recomendar a un amigo
      </h2>

      {done || friends.length === 0 ? (
        <>
          <p role="status" className={done ? "form-notice" : "text-sm text-fg-muted"}>
            {done || "Todavía no estás en el foro de ningún amigo. Pídele su link de invitación para poder recomendarle animes."}
          </p>
          <button type="button" onClick={close} className="btn btn-secondary mt-4 w-full">
            Cerrar
          </button>
        </>
      ) : (
        <RecommendForm
          anime={anime}
          forumId={forumId}
          onAdded={() => setDone(`Recomendaste "${anime.title}" a ${friends.find((f) => f.id === forumId)?.name}.`)}
          onCancel={close}
          cancelLabel="Cancelar"
        >
          <div className="form-field">
            <label htmlFor={`${id}-forum`} className="form-label">
              ¿A quién se lo recomiendas?
            </label>
            <select id={`${id}-forum`} required value={forumId} onChange={(e) => setForumId(e.target.value)} className="field">
              <option value="">Elige un foro</option>
              {friends.map((friend) => (
                <option key={friend.id} value={friend.id}>
                  {friend.name}
                </option>
              ))}
            </select>
          </div>
        </RecommendForm>
      )}
    </dialog>
  );
}
