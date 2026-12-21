"use client";

import { useState } from "react";
import Link from "next/link";
import SiteHeader, { type HeaderUser } from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import Avatar from "@/components/avatar";
import { MessageSquareIcon, ThumbsDownIcon, ThumbsUpIcon, TrashIcon } from "@/components/icons";
import { getTierBadgeClass, getTierBadgeStyle } from "@/lib/tier-styles";
import {
  STATUS_LABELS,
  commentDeleteBlock,
  getStatusBadgeClass,
  isLockedStatus,
  recommendationDeleteBlock,
  type AnimeStatus,
} from "@/lib/community";

interface AnimeRef {
  id: string;
  title: string;
  imageUrl: string;
  status: string;
  forumName: string;
  isOwnForum: boolean;
}

export interface ActivityData {
  recommendations: (AnimeRef & {
    tier: string | null;
    createdAt: string;
    commentsCount: number;
    votesCount: number;
  })[];
  comments: {
    id: string;
    body: string;
    gifUrl: string | null;
    createdAt: string;
    isReply: boolean;
    replies: number;
    /** true si el comentario justifica un "No me gusta" vigente. */
    isDislike?: boolean;
    anime: AnimeRef;
  }[];
  votes: { id: string; createdAt: string; anime: AnimeRef }[];
  dislikes: {
    id: string;
    createdAt: string;
    comment: { id: string; body: string; gifUrl: string | null };
    anime: AnimeRef;
  }[];
}

type Tab = "all" | "recommendations" | "comments" | "votes" | "dislikes";
type Notice = { text: string; type: "error" | "success" } | null;

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" });
}

function forumLabel(anime: AnimeRef) {
  return anime.isOwnForum ? "en tu foro" : `en el foro de ${anime.forumName}`;
}

function statusLabel(status: string) {
  return STATUS_LABELS[status as AnimeStatus] ?? status;
}

async function readError(res: Response, fallback: string) {
  try {
    return (await res.json()).error || fallback;
  } catch {
    return fallback;
  }
}

function Thumb({ anime }: { anime: AnimeRef }) {
  return (
    <Link
      href={`/anime/${anime.id}`}
      className="block h-20 w-14 shrink-0 overflow-hidden rounded-xl bg-surface-subtle shadow-card focus-visible:outline-2 focus-visible:outline-ring"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={anime.imageUrl} alt={anime.title} className="h-full w-full object-cover" />
    </Link>
  );
}

function LockedBadge({ reason }: { reason: string }) {
  return (
    <span
      title={reason}
      className="rounded-full border border-info-border bg-info-soft px-2.5 py-1 text-[11px] font-semibold text-info"
    >
      Guardado
    </span>
  );
}

export default function ActivityPanel({ currentUser, initialData }: { currentUser: HeaderUser; initialData: ActivityData }) {
  const [data, setData] = useState(initialData);
  const [tab, setTab] = useState<Tab>("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);

  async function deleteRecommendation(rec: ActivityData["recommendations"][number]) {
    if (!window.confirm(`¿Eliminar tu recomendación de "${rec.title}"? Esto no se puede deshacer.`)) return;
    setBusyId(rec.id);
    setNotice(null);
    try {
      const res = await fetch(`/api/recommendations/${rec.id}`, { method: "DELETE" });
      if (!res.ok) {
        setNotice({ text: await readError(res, "No se pudo eliminar la recomendación."), type: "error" });
        return;
      }
      setData((d) => ({
        recommendations: d.recommendations.filter((r) => r.id !== rec.id),
        comments: d.comments.filter((c) => c.anime.id !== rec.id),
        votes: d.votes.filter((v) => v.anime.id !== rec.id),
        dislikes: d.dislikes.filter((x) => x.anime.id !== rec.id),
      }));
      setNotice({ text: "Recomendación eliminada.", type: "success" });
    } catch {
      setNotice({ text: "Error de conexión al eliminar la recomendación.", type: "error" });
    } finally {
      setBusyId(null);
    }
  }

  async function deleteComment(comment: ActivityData["comments"][number]) {
    const message =
      comment.replies > 0
        ? `¿Eliminar este comentario? También se borrarán ${comment.replies === 1 ? "su respuesta" : `sus ${comment.replies} respuestas`}.`
        : "¿Eliminar este comentario?";
    if (!window.confirm(message)) return;
    setBusyId(comment.id);
    setNotice(null);
    try {
      const res = await fetch(`/api/comments/${comment.id}`, { method: "DELETE" });
      if (!res.ok) {
        setNotice({ text: await readError(res, "No se pudo eliminar el comentario."), type: "error" });
        return;
      }
      // Si el comentario justificaba un "No me gusta", el dislike se borra con él.
      setData((d) => ({
        ...d,
        comments: d.comments.filter((c) => c.id !== comment.id),
        dislikes: d.dislikes.filter((x) => x.comment.id !== comment.id),
      }));
      setData((d) => ({
        ...d,
        recommendations: d.recommendations.map((r) =>
          r.id === comment.anime.id ? { ...r, commentsCount: Math.max(0, r.commentsCount - 1 - comment.replies) } : r
        ),
      }));
      setNotice({ text: "Comentario eliminado.", type: "success" });
    } catch {
      setNotice({ text: "Error de conexión al eliminar el comentario.", type: "error" });
    } finally {
      setBusyId(null);
    }
  }

  async function removeVote(vote: ActivityData["votes"][number]) {
    setBusyId(vote.id);
    setNotice(null);
    try {
      const res = await fetch(`/api/recommendations/${vote.anime.id}/vote`, { method: "POST" });
      if (!res.ok) {
        setNotice({ text: await readError(res, "No se pudo quitar el me gusta."), type: "error" });
        return;
      }
      const result = await res.json();
      if (result.hasVoted) {
        // El voto se volvió a poner (no debería pasar): lo devolvemos a su estado.
        await fetch(`/api/recommendations/${vote.anime.id}/vote`, { method: "POST" });
        setNotice({ text: "No se pudo quitar el me gusta. Recarga la página.", type: "error" });
        return;
      }
      setData((d) => ({
        ...d,
        votes: d.votes.filter((v) => v.id !== vote.id),
        recommendations: d.recommendations.map((r) =>
          r.id === vote.anime.id ? { ...r, votesCount: Math.max(0, r.votesCount - 1) } : r
        ),
      }));
      setNotice({ text: `Quitaste tu me gusta de "${vote.anime.title}".`, type: "success" });
    } catch {
      setNotice({ text: "Error de conexión al quitar el me gusta.", type: "error" });
    } finally {
      setBusyId(null);
    }
  }

  async function removeDislike(dislike: ActivityData["dislikes"][number]) {
    setBusyId(dislike.id);
    setNotice(null);
    try {
      const res = await fetch(`/api/recommendations/${dislike.anime.id}/dislike`, { method: "DELETE" });
      if (!res.ok) {
        setNotice({ text: await readError(res, "No se pudo quitar el No me gusta."), type: "error" });
        return;
      }
      setData((d) => ({
        ...d,
        dislikes: d.dislikes.filter((x) => x.id !== dislike.id),
        comments: d.comments.map((c) => (c.id === dislike.comment.id ? { ...c, isDislike: false } : c)),
      }));
      setNotice({
        text: `Quitaste tu No me gusta de "${dislike.anime.title}". Tu comentario sigue publicado.`,
        type: "success",
      });
    } catch {
      setNotice({ text: "Error de conexión al quitar el No me gusta.", type: "error" });
    } finally {
      setBusyId(null);
    }
  }

  function renderRecommendation(rec: ActivityData["recommendations"][number], showKind: boolean) {
    const block = recommendationDeleteBlock(rec);
    return (
      <li key={`r-${rec.id}`} className="flex gap-4 p-4 sm:p-5">
        <Thumb anime={rec} />
        <div className="min-w-0 flex-1">
          {showKind && <p className="text-xs font-semibold text-fg-subtle">Recomendaste un anime</p>}
          <Link href={`/anime/${rec.id}`} className="font-display text-lg font-extrabold leading-tight hover:text-primary">
            {rec.title}
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            <span className={`rounded-full border px-2.5 py-1 font-semibold ${getStatusBadgeClass(rec.status)}`}>
              {statusLabel(rec.status)}
            </span>
            {rec.tier && (
              <span style={getTierBadgeStyle(rec.tier)} className={`rounded-full border px-2.5 py-1 font-bold ${getTierBadgeClass(rec.tier)}`}>
                Tier {rec.tier}
              </span>
            )}
            <span className="inline-flex items-center gap-1 text-fg-muted">
              <ThumbsUpIcon className="h-3.5 w-3.5" /> {rec.votesCount}
            </span>
            <span className="inline-flex items-center gap-1 text-fg-muted">
              <MessageSquareIcon className="h-3.5 w-3.5" /> {rec.commentsCount}
            </span>
            <span className="text-fg-subtle">
              {forumLabel(rec)} · {formatDate(rec.createdAt)}
            </span>
          </div>
        </div>
        <div className="self-start">
          {block ? (
            isLockedStatus(rec.status) ? (
              <LockedBadge reason={block} />
            ) : (
              <span title={block} className="text-[11px] font-semibold text-fg-subtle">
                Con debate
              </span>
            )
          ) : (
            <button
              type="button"
              disabled={busyId === rec.id}
              onClick={() => deleteRecommendation(rec)}
              aria-label={`Eliminar recomendación de ${rec.title}`}
              title="Eliminar recomendación"
              className="rounded-full p-2 text-fg-subtle transition-colors hover:bg-danger-soft hover:text-danger disabled:opacity-50"
            >
              <TrashIcon className="h-4 w-4" />
            </button>
          )}
        </div>
      </li>
    );
  }

  function renderComment(comment: ActivityData["comments"][number], showKind: boolean) {
    // En su propio foro el dueño siempre puede borrar.
    const block = comment.anime.isOwnForum ? null : commentDeleteBlock(comment.anime.status);
    return (
      <li key={`c-${comment.id}`} className="flex gap-4 p-4 sm:p-5">
        <Thumb anime={comment.anime} />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-fg-subtle">
            {showKind ? (comment.isReply ? "Respondiste en " : "Comentaste en ") : comment.isReply ? "Respuesta en " : "En "}
            <Link href={`/anime/${comment.anime.id}`} className="text-primary hover:underline">
              {comment.anime.title}
            </Link>
            {" "}
            {forumLabel(comment.anime)} · {formatDate(comment.createdAt)}
          </p>
          {comment.isDislike && (
            <span className="mt-1 inline-flex items-center gap-1 rounded-md border border-danger-border bg-danger-soft px-1.5 py-px text-[10px] font-semibold text-danger">
              <ThumbsDownIcon className="h-3 w-3" />
              Justifica tu No me gusta
            </span>
          )}
          {comment.body && <p className="mt-1 whitespace-pre-wrap break-words text-sm text-fg">{comment.body}</p>}
          {comment.gifUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={comment.gifUrl} alt="GIF" loading="lazy" className="mt-2 max-h-32 rounded-lg border border-border" />
          )}
          {comment.replies > 0 && (
            <p className="mt-1 text-xs text-fg-subtle">
              {comment.replies === 1 ? "1 respuesta" : `${comment.replies} respuestas`}
            </p>
          )}
        </div>
        <div className="self-start">
          {block ? (
            <LockedBadge reason={block} />
          ) : (
            <button
              type="button"
              disabled={busyId === comment.id}
              onClick={() => deleteComment(comment)}
              aria-label="Eliminar comentario"
              title="Eliminar comentario"
              className="rounded-full p-2 text-fg-subtle transition-colors hover:bg-danger-soft hover:text-danger disabled:opacity-50"
            >
              <TrashIcon className="h-4 w-4" />
            </button>
          )}
        </div>
      </li>
    );
  }

  function renderVote(vote: ActivityData["votes"][number], showKind: boolean) {
    return (
      <li key={`v-${vote.id}`} className="flex items-center gap-4 p-4 sm:p-5">
        <Thumb anime={vote.anime} />
        <div className="min-w-0 flex-1">
          {showKind && <p className="text-xs font-semibold text-fg-subtle">Te gustó</p>}
          <Link href={`/anime/${vote.anime.id}`} className="font-semibold hover:text-primary">
            {vote.anime.title}
          </Link>
          <p className="mt-0.5 text-xs text-fg-subtle">
            {statusLabel(vote.anime.status)} · {forumLabel(vote.anime)} · {formatDate(vote.createdAt)}
          </p>
        </div>
        <button
          type="button"
          disabled={busyId === vote.id}
          onClick={() => removeVote(vote)}
          className="btn btn-ghost min-h-8 px-3 py-1 text-xs"
        >
          Quitar me gusta
        </button>
      </li>
    );
  }

  function renderDislike(dislike: ActivityData["dislikes"][number], showKind: boolean) {
    return (
      <li key={`d-${dislike.id}`} className="flex gap-4 p-4 sm:p-5">
        <Thumb anime={dislike.anime} />
        <div className="min-w-0 flex-1">
          {showKind && <p className="text-xs font-semibold text-fg-subtle">No te gustó</p>}
          <Link href={`/anime/${dislike.anime.id}`} className="font-semibold hover:text-primary">
            {dislike.anime.title}
          </Link>
          <p className="mt-0.5 text-xs text-fg-subtle">
            {statusLabel(dislike.anime.status)} · {forumLabel(dislike.anime)} · {formatDate(dislike.createdAt)}
          </p>
          {dislike.comment.body && (
            <p className="mt-1.5 line-clamp-3 whitespace-pre-wrap break-words border-l-2 border-danger-border pl-2 text-sm text-fg-muted">
              {dislike.comment.body}
            </p>
          )}
        </div>
        <button
          type="button"
          disabled={busyId === dislike.id}
          onClick={() => removeDislike(dislike)}
          title="Quita la marca; tu comentario sigue publicado"
          className="btn btn-ghost min-h-8 self-start px-3 py-1 text-xs"
        >
          Quitar No me gusta
        </button>
      </li>
    );
  }

  const timeline = [
    ...data.recommendations.map((item) => ({ kind: "rec" as const, date: item.createdAt, item })),
    ...data.comments.map((item) => ({ kind: "comment" as const, date: item.createdAt, item })),
    ...data.votes.map((item) => ({ kind: "vote" as const, date: item.createdAt, item })),
    ...data.dislikes.map((item) => ({ kind: "dislike" as const, date: item.createdAt, item })),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: "all", label: "Todo", count: timeline.length },
    { id: "recommendations", label: "Recomendaciones", count: data.recommendations.length },
    { id: "comments", label: "Comentarios", count: data.comments.length },
    { id: "votes", label: "Me gusta", count: data.votes.length },
    { id: "dislikes", label: "No me gusta", count: data.dislikes.length },
  ];

  const emptyText: Record<Tab, string> = {
    all: "Todavía no tienes actividad. Recomienda un anime o comenta en un debate para empezar.",
    recommendations: "Aún no has recomendado ningún anime.",
    comments: "Aún no has comentado en ningún debate.",
    votes: "Aún no le has dado me gusta a ninguna recomendación.",
    dislikes: "No has marcado No me gusta en ningún anime.",
  };

  const rows =
    tab === "all"
      ? timeline.map((entry) =>
          entry.kind === "rec"
            ? renderRecommendation(entry.item, true)
            : entry.kind === "comment"
              ? renderComment(entry.item, true)
              : entry.kind === "vote"
                ? renderVote(entry.item, true)
                : renderDislike(entry.item, true)
        )
      : tab === "recommendations"
        ? data.recommendations.map((r) => renderRecommendation(r, false))
        : tab === "comments"
          ? data.comments.map((c) => renderComment(c, false))
          : tab === "votes"
            ? data.votes.map((v) => renderVote(v, false))
            : data.dislikes.map((x) => renderDislike(x, false));

  const label = currentUser.name || currentUser.email || "?";

  return (
    <div className="min-h-screen text-fg flex flex-col">
      <SiteHeader user={currentUser} showBackToForum />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <section className="card relative overflow-hidden p-6 sm:p-8">
          <div aria-hidden="true" className="bg-brand pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full opacity-20 blur-3xl" />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <Avatar label={label} size="lg" />
              <div className="min-w-0">
                <h1 className="truncate text-2xl font-extrabold tracking-tight sm:text-3xl">Mi actividad</h1>
                <p className="truncate text-sm text-fg-muted">{label}</p>
              </div>
            </div>
            <dl className="flex flex-wrap gap-3">
              {[
                { label: "Recomendaciones", value: data.recommendations.length, color: "text-primary" },
                { label: "Comentarios", value: data.comments.length, color: "text-info" },
                { label: "Me gusta", value: data.votes.length, color: "text-success" },
              ].map((stat) => (
                <div key={stat.label} className="rounded-2xl border border-border bg-surface/70 px-4 py-2">
                  <dt className="text-xs font-medium text-fg-muted">{stat.label}</dt>
                  <dd className={`font-display text-2xl font-extrabold ${stat.color}`}>{stat.value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <p className="relative mt-5 text-xs text-fg-subtle">
            Puedes borrar tus recomendaciones sin comentarios y tus comentarios. Cuando un anime pasa a &quot;Lo veré&quot;,
            &quot;Viendo actualmente&quot; o &quot;Terminado&quot;, su debate queda <strong className="text-fg-muted">guardado</strong> y ya no
            se puede borrar.
          </p>
        </section>

        <div className="mt-6 mb-4 overflow-x-auto">
          <div role="tablist" aria-label="Tipo de actividad" className="segmented">
            {tabs.map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className="segmented-item">
                {t.label}
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${tab === t.id ? "bg-brand text-white" : "bg-surface text-fg-subtle"}`}>
                  {t.count}
                </span>
              </button>
            ))}
          </div>
        </div>

        {notice && (
          <div role={notice.type === "error" ? "alert" : "status"} className={`mb-4 justify-between ${notice.type === "error" ? "form-error" : "form-notice"}`}>
            <span>{notice.text}</span>
            <button type="button" onClick={() => setNotice(null)} className="text-xs font-semibold underline">
              Cerrar
            </button>
          </div>
        )}

        {rows.length === 0 ? (
          <div className="card p-10 text-center text-sm text-fg-muted">{emptyText[tab]}</div>
        ) : (
          <ul className="card divide-y divide-border overflow-hidden">{rows}</ul>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
