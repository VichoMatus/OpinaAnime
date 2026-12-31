"use client";

import { useId, useState, type FormEvent, type ReactNode } from "react";
import type { CatalogAnime } from "@/components/anime-search";
import type { OwnAnime } from "@/components/own-anime-form";
import { RATIONALE_MAX, RATIONALE_MIN, validateRationale, type AnimeStatus } from "@/lib/community";

export type ForumAnime = Pick<CatalogAnime, "externalId" | "title" | "imageUrl" | "type" | "year" | "mal_id">;
export type CreatedAnime = OwnAnime & { rationale: string };

/**
 * Agrega un anime a un foro (sin `forumId`, al propio). Devuelve null si ya estaba
 * y lanza un Error con un mensaje para mostrar si falla.
 */
export async function addToForum(
  anime: ForumAnime,
  details: { forumId?: string; rationale?: string; status?: AnimeStatus }
): Promise<CreatedAnime | null> {
  const mal_id = anime.mal_id || parseInt(anime.externalId, 10) || null;
  try {
    if (!mal_id) {
      // Sin mal_id la base no detecta repetidos: se busca por título.
      const params = new URLSearchParams({ title: anime.title });
      if (details.forumId) params.set("forumId", details.forumId);
      const check = await fetch(`/api/recommendations/check?${params}`);
      const found = await check.json().catch(() => ({}));
      if (!check.ok) throw new Error(found.error || "No pudimos verificar si el anime ya está en el foro.");
      if (found.exists) return null;
    }

    const res = await fetch("/api/recommendations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...details, title: anime.title, imageUrl: anime.imageUrl, mal_id }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 409) return null;
    if (!res.ok) throw new Error(data.error || "No pudimos agregar el anime.");
    return data;
  } catch (err) {
    // fetch lanza TypeError cuando no hay conexión.
    throw err instanceof TypeError ? new Error("Error de conexión. Inténtalo de nuevo.") : err;
  }
}

interface RecommendFormProps {
  anime: ForumAnime;
  forumId: string;
  onAdded: (anime: CreatedAnime) => void;
  onCancel: () => void;
  cancelLabel?: string;
  /** Campos extra antes del motivo. */
  children?: ReactNode;
}

/** Recomendar un anime en el foro de otra persona: exige explicar por qué. */
export default function RecommendForm({
  anime,
  forumId,
  onAdded,
  onCancel,
  cancelLabel = "Elegir otro anime",
  children,
}: RecommendFormProps) {
  const rationaleId = useId();
  const [rationale, setRationale] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const length = rationale.trim().length;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const invalid = validateRationale(rationale);
    if (invalid) {
      setError(invalid);
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const added = await addToForum(anime, { forumId, rationale: rationale.trim() });
      if (added) onAdded(added);
      else setError("Este anime ya está en el foro.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocurrió un error al publicar.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="form-stack">
      <div className="rounded-2xl border border-border bg-surface-subtle p-3 flex gap-3.5 items-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={anime.imageUrl}
          alt={anime.title}
          className="w-16 h-22 object-cover rounded-xl bg-surface shrink-0 shadow-card"
        />
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-bold text-fg truncate">{anime.title}</h3>
          <p className="text-xs text-fg-subtle mt-0.5">
            {[anime.type ?? "Anime", anime.year].filter(Boolean).join(" • ")}
          </p>
          <button
            type="button"
            onClick={onCancel}
            className="mt-2 text-xs font-semibold text-primary hover:text-primary-hover underline underline-offset-2 transition-colors cursor-pointer"
          >
            {cancelLabel}
          </button>
        </div>
      </div>

      {children}

      <div className="form-field">
        <label htmlFor={rationaleId} className="form-label">
          ¿Por qué deberíamos verlo?
        </label>
        <textarea
          id={rationaleId}
          required
          rows={5}
          minLength={RATIONALE_MIN}
          maxLength={RATIONALE_MAX}
          value={rationale}
          onChange={(e) => setRationale(e.target.value)}
          aria-describedby={`${rationaleId}-count`}
          placeholder="Cuéntanos qué lo hace especial, su ambiente o por qué engancha, sin spoilers."
          className="field resize-none"
        />
        <div className="h-1 w-full overflow-hidden rounded-md bg-surface-subtle" aria-hidden="true">
          <div
            className="bg-brand h-full rounded-md transition-all"
            style={{ width: `${Math.min(100, (length / RATIONALE_MIN) * 100)}%` }}
          />
        </div>
        <p id={`${rationaleId}-count`} className={`text-xs ${length >= RATIONALE_MIN ? "text-success" : "text-fg-subtle"}`}>
          {length >= RATIONALE_MIN
            ? `${length} caracteres. ¡Listo para publicar!`
            : `Mínimo ${RATIONALE_MIN} caracteres (llevas ${length}).`}
        </p>
      </div>

      {error && (
        <div role="alert" className="form-error">
          <span>{error}</span>
        </div>
      )}

      <button type="submit" disabled={submitting} className="btn btn-primary w-full">
        {submitting ? "Publicando recomendación..." : "Publicar recomendación"}
      </button>
    </form>
  );
}
