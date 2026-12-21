"use client";

import { useId, useState, type FormEvent } from "react";
import type { CatalogAnime } from "@/components/anime-search";
import { STATUS_LABELS, type AnimeStatus } from "@/lib/community";
import { TIER_CONFIGS, type Tier } from "@/lib/tier-styles";

export interface OwnAnime {
  id: string;
  mal_id: number | null;
  title: string;
  imageUrl: string;
  status: string;
  tier: Tier | null;
  tierOrder: number;
  score: number | null;
  adminReview: string | null;
  createdAt: string;
}

interface OwnAnimeFormProps {
  anime: CatalogAnime;
  onAdded: (anime: OwnAnime) => void;
  onCancel: () => void;
}

const OWN_STATUSES: AnimeStatus[] = ["COMPLETED", "WATCHING", "PENDING", "DROPPED"];

/** El dueño agrega a su foro un anime que nadie le recomendó. */
export default function OwnAnimeForm({ anime, onAdded, onCancel }: OwnAnimeFormProps) {
  const id = useId();
  const [status, setStatus] = useState<AnimeStatus>("COMPLETED");
  const [tier, setTier] = useState("");
  const [score, setScore] = useState("");
  const [review, setReview] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  // Un anime que aún no empieza no tiene nota ni reseña.
  const canRate = status !== "PENDING";
  // La Tier List es de animes terminados.
  const canTier = status === "COMPLETED";

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/recommendations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: anime.title,
          imageUrl: anime.imageUrl,
          mal_id: anime.mal_id || parseInt(anime.externalId, 10) || null,
          status,
          tier: canTier && tier ? tier : null,
          score: canRate && score ? Number(score) : null,
          adminReview: canRate ? review : null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "No pudimos agregar el anime.");
        return;
      }
      onAdded(data);
    } catch {
      setError("Error de conexión al agregar el anime.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="form-stack">
      <div className="flex items-center gap-3.5 rounded-2xl border border-border bg-surface-subtle p-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={anime.imageUrl} alt="" className="h-22 w-16 shrink-0 rounded-xl bg-surface object-cover shadow-card" />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-bold text-fg">{anime.title}</h3>
          <p className="mt-0.5 text-xs text-fg-subtle">
            {[anime.type ?? "Anime", anime.year].filter(Boolean).join(" • ")}
          </p>
          <button
            type="button"
            onClick={onCancel}
            className="mt-2 cursor-pointer text-xs font-semibold text-primary underline underline-offset-2 hover:text-primary-hover"
          >
            Elegir otro anime
          </button>
        </div>
      </div>

      <div className="form-field">
        <label htmlFor={`${id}-status`} className="form-label">Estado</label>
        <select id={`${id}-status`} value={status} onChange={(e) => setStatus(e.target.value as AnimeStatus)} className="field">
          {OWN_STATUSES.map((value) => (
            <option key={value} value={value}>{STATUS_LABELS[value]}</option>
          ))}
        </select>
      </div>

      {canRate && (
        <>
          <div className={`grid gap-3 ${canTier ? "grid-cols-2" : ""}`}>
            {canTier && (
            <div className="form-field">
              <label htmlFor={`${id}-tier`} className="form-label">Tier</label>
              <select id={`${id}-tier`} value={tier} onChange={(e) => setTier(e.target.value)} className="field">
                <option value="">Sin tier</option>
                {TIER_CONFIGS.map((t) => (
                  <option key={t.name} value={t.name}>{`${t.name} · ${t.subtitle}`}</option>
                ))}
              </select>
            </div>
            )}
            <div className="form-field">
              <label htmlFor={`${id}-score`} className="form-label">Nota</label>
              <ScoreSelect id={`${id}-score`} value={score} onChange={setScore} />
            </div>
          </div>
          <div className="form-field">
            <label htmlFor={`${id}-review`} className="form-label">Tu reseña (opcional)</label>
            <textarea
              id={`${id}-review`}
              rows={3}
              value={review}
              onChange={(e) => setReview(e.target.value)}
              placeholder="Qué te pareció, sin spoilers."
              className="field resize-none"
            />
          </div>
        </>
      )}

      {error && <p role="alert" className="form-error">{error}</p>}

      <button type="submit" disabled={saving} className="btn btn-primary w-full">
        {saving ? "Agregando..." : "Agregar a mi foro"}
      </button>
    </form>
  );
}

export function ScoreSelect({ id, value, onChange }: { id: string; value: string; onChange: (value: string) => void }) {
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className="field">
      <option value="">Sin nota</option>
      {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => (
        <option key={n} value={n}>{`${n}/10`}</option>
      ))}
    </select>
  );
}
