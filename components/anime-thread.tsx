"use client";

import { useState, useId, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import { getTierBadgeClass, getTierBadgeStyle } from "@/lib/tier-styles";
import { ExternalLinkIcon, TrashIcon, ThumbsUpIcon, ThumbsDownIcon } from "@/components/icons";
import {
  COMMENT_MAX,
  DISLIKE_REASON_MIN,
  STATUS_LABELS,
  applyReaction,
  commentDeleteBlock,
  getStatusBadgeClass,
  recommendationDeleteBlock,
} from "@/lib/community";
import Avatar from "@/components/avatar";
import ReportForm from "@/components/report-form";
import GifPicker from "@/components/gif-picker";
import { ScoreSelect } from "@/components/own-anime-form";
import type { ForumInfo } from "@/lib/forum";
import type { GifResult } from "@/lib/gifs";

export type Role = "ADMIN" | "USER";

export interface UserSession {
  id: string;
  name?: string | null;
  email?: string | null;
  role: Role;
}

export interface CommentItem {
  id: string;
  body: string;
  gifUrl?: string | null;
  createdAt: string | Date;
  authorId: string;
  parentId?: string | null;
  /** true si este comentario justifica un "No me gusta". */
  isDislike?: boolean;
  author: { id: string; name: string };
}

export interface RecommendationDetail {
  id: string;
  mal_id: number | null;
  title: string;
  imageUrl: string;
  rationale: string;
  adminReview: string | null;
  tier: "S" | "A" | "B" | "C" | "D" | "E" | null;
  score: number | null;
  status: string;
  createdAt: string | Date;
  authorId: string;
  author: { id: string; name: string };
  comments: CommentItem[];
  votesCount: number;
  hasVoted: boolean;
  dislikesCount: number;
  hasDisliked: boolean;
}

interface AnimeThreadProps {
  forum: ForumInfo;
  recommendation: RecommendationDetail;
  currentUser: UserSession;
  notice?: string;
  /** Abre el formulario de "No me gusta" al cargar (llegada desde el foro con ?dislike=1). */
  openDislike?: boolean;
}

type ReactionCounts = Pick<RecommendationDetail, "votesCount" | "dislikesCount" | "hasVoted" | "hasDisliked">;

const statusLabels: Record<string, string> = STATUS_LABELS;

/** "hace 5 min", "ayer", o la fecha si es antigua. */
function formatRelative(date: string | Date): string {
  const then = new Date(date).getTime();
  const diff = Math.round((Date.now() - then) / 1000);
  if (diff < 60) return "ahora";
  if (diff < 3600) return `hace ${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `hace ${Math.floor(diff / 3600)} h`;
  if (diff < 172800) return "ayer";
  if (diff < 604800) return `hace ${Math.floor(diff / 86400)} días`;
  return new Date(date).toLocaleDateString("es-ES");
}

/** Vista previa del GIF elegido antes de enviarlo. */
function GifAttachment({ gif, onRemove }: { gif: GifResult; onRemove: () => void }) {
  return (
    <div className="relative inline-block">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={gif.previewUrl} alt={gif.title} className="max-h-40 rounded-xl border border-border" />
      <button
        type="button"
        onClick={onRemove}
        aria-label="Quitar GIF"
        title="Quitar GIF"
        className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-md bg-fg text-bg text-xs font-bold shadow-card"
      >
        ×
      </button>
    </div>
  );
}

export default function AnimeThread({
  forum,
  recommendation: initialData,
  currentUser,
  notice,
  openDislike = false,
}: AnimeThreadProps) {
  const router = useRouter();
  const commentTextareaId = useId();
  const adminTierId = useId();
  const adminStatusId = useId();
  const adminScoreId = useId();
  const adminReviewId = useId();
  const dislikeTextareaId = useId();
  const dislikeHintId = useId();
  const dislikeTextareaRef = useRef<HTMLTextAreaElement>(null);

  const [item, setItem] = useState<RecommendationDetail>(initialData);
  const [comments, setComments] = useState<CommentItem[]>(initialData.comments);
  const [newCommentBody, setNewCommentBody] = useState("");
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [commentError, setCommentError] = useState("");
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState("");
  const [replySubmitting, setReplySubmitting] = useState(false);
  const [replyError, setReplyError] = useState("");
  const [newCommentGif, setNewCommentGif] = useState<GifResult | null>(null);
  const [replyGif, setReplyGif] = useState<GifResult | null>(null);

  const [adminTier, setAdminTier] = useState<string>(initialData.tier ?? "");
  const [adminScore, setAdminScore] = useState<string>(initialData.score ? String(initialData.score) : "");
  const [adminStatus, setAdminStatus] = useState<string>(initialData.status);
  const [adminReviewText, setAdminReviewText] = useState<string>(initialData.adminReview ?? "");
  const [adminSaving, setAdminSaving] = useState(false);
  const [adminMessage, setAdminMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);
  const [threadError, setThreadError] = useState("");

  const [dislikeOpen, setDislikeOpen] = useState(openDislike && forum.canParticipate && !initialData.hasDisliked);
  const [dislikeBody, setDislikeBody] = useState("");
  const [dislikeGif, setDislikeGif] = useState<GifResult | null>(null);
  const [dislikeSubmitting, setDislikeSubmitting] = useState(false);
  const [dislikeError, setDislikeError] = useState("");

  // Al abrir el formulario de "No me gusta", llevar el foco al comentario obligatorio.
  useEffect(() => {
    if (!dislikeOpen) return;
    const textarea = dislikeTextareaRef.current;
    textarea?.scrollIntoView({ behavior: "smooth", block: "center" });
    textarea?.focus({ preventScroll: true });
  }, [dislikeOpen]);

  const { isOwner, canModerate, canParticipate } = forum;
  const forumHref = isOwner ? "/" : `/foro/${forum.username}`;
  // Lo agregó el propio dueño: no hay recomendación que responder.
  const isOwnAnime = item.authorId === forum.id;
  const reviewRequired = adminStatus === "COMPLETED" && !isOwnAnime;
  const isAuthor = item.authorId === currentUser.id;
  const canDeleteRecommendation =
    canModerate ||
    (canParticipate && isAuthor && !recommendationDeleteBlock({ status: item.status, commentsCount: comments.length }));
  const threadLocked = !canModerate && Boolean(commentDeleteBlock(item.status));

  // Actualización rápida directa de Tier o Estado
  async function handleQuickUpdate(updates: { tier?: "S" | "A" | "B" | "C" | "D" | "E" | null; status?: string }) {
    const prevTier = item.tier;
    const prevStatus = item.status;
    const revert = () => {
      setItem((prev) => ({ ...prev, tier: prevTier, status: prevStatus }));
      setAdminTier(prevTier ?? "");
      setAdminStatus(prevStatus);
    };
    setThreadError("");

    setItem((prev) => ({ ...prev, ...updates }));
    if (updates.tier !== undefined) setAdminTier(updates.tier ?? "");
    if (updates.status !== undefined) setAdminStatus(updates.status);

    try {
      const res = await fetch(`/api/recommendations/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });

      if (!res.ok) {
        const errorData = await res.json();
        setThreadError(errorData.error || "No se pudo actualizar el estado del anime.");
        revert();
      }
    } catch {
      setThreadError("Error de conexión al actualizar el anime.");
      revert();
    }
  }

  function setReaction(counts: ReactionCounts) {
    setItem((prev) => ({
      ...prev,
      votesCount: counts.votesCount,
      dislikesCount: counts.dislikesCount,
      hasVoted: counts.hasVoted,
      hasDisliked: counts.hasDisliked,
    }));
  }

  async function handleToggleVote() {
    const prev: ReactionCounts = {
      votesCount: item.votesCount,
      dislikesCount: item.dislikesCount,
      hasVoted: item.hasVoted,
      hasDisliked: item.hasDisliked,
    };
    const next = applyReaction(prev, "toggleLike");

    // Actualización optimista (dar "me gusta" quita el "No me gusta").
    setReaction({
      ...next,
      votesCount: Math.max(0, prev.votesCount + (next.hasVoted ? 1 : 0) - (prev.hasVoted ? 1 : 0)),
      dislikesCount: Math.max(0, prev.dislikesCount - (prev.hasDisliked && !next.hasDisliked ? 1 : 0)),
    });
    if (next.hasVoted) setDislikeOpen(false);

    try {
      const res = await fetch(`/api/recommendations/${item.id}/vote`, {
        method: "POST",
      });
      setReaction(res.ok ? await res.json() : prev);
    } catch {
      setReaction(prev);
    }
  }

  function handleDislikeButton() {
    setDislikeError("");
    if (item.hasDisliked) {
      handleRemoveDislike();
      return;
    }
    setDislikeOpen((open) => !open);
  }

  async function handleRemoveDislike() {
    const prev: ReactionCounts = {
      votesCount: item.votesCount,
      dislikesCount: item.dislikesCount,
      hasVoted: item.hasVoted,
      hasDisliked: item.hasDisliked,
    };
    setReaction({ ...prev, hasDisliked: false, dislikesCount: Math.max(0, prev.dislikesCount - 1) });
    setThreadError("");

    try {
      const res = await fetch(`/api/recommendations/${item.id}/dislike`, { method: "DELETE" });
      if (res.ok) {
        setReaction(await res.json());
        // El comentario sigue publicado, pero ya no justifica un dislike.
        setComments((list) =>
          list.map((c) => (c.isDislike && c.authorId === currentUser.id ? { ...c, isDislike: false } : c))
        );
      } else {
        setReaction(prev);
        const err = await res.json().catch(() => ({}));
        setThreadError(err.error || "No se pudo quitar tu \"No me gusta\".");
      }
    } catch {
      setReaction(prev);
      setThreadError("Error de conexión al quitar tu \"No me gusta\".");
    }
  }

  async function handleSubmitDislike(e: React.FormEvent) {
    e.preventDefault();
    if (dislikeSubmitting) return;
    if (dislikeBody.trim().length < DISLIKE_REASON_MIN) {
      setDislikeError(`Explica por qué no te gusta con al menos ${DISLIKE_REASON_MIN} caracteres.`);
      dislikeTextareaRef.current?.focus();
      return;
    }

    setDislikeSubmitting(true);
    setDislikeError("");
    try {
      const res = await fetch(`/api/recommendations/${item.id}/dislike`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: dislikeBody, gifUrl: dislikeGif?.url ?? null }),
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok) {
        setComments((prev) => [...prev, data.comment]);
        setReaction(data);
        setDislikeOpen(false);
        setDislikeBody("");
        setDislikeGif(null);
      } else {
        setDislikeError(data.error || "No pudimos registrar tu \"No me gusta\".");
      }
    } catch {
      setDislikeError("Error de conexión al registrar tu \"No me gusta\".");
    } finally {
      setDislikeSubmitting(false);
    }
  }

  async function handleAdminSave(e: React.FormEvent) {
    e.preventDefault();
    setAdminSaving(true);
    setAdminMessage(null);

    try {
      const res = await fetch(`/api/recommendations/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tier: adminTier || null,
          status: adminStatus,
          score: adminScore ? Number(adminScore) : null,
          adminReview: adminReviewText.trim() || null,
        }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "No se pudo guardar la reseña final.");
      }

      const updated = await res.json();
      setItem((prev) => ({
        ...prev,
        tier: updated.tier,
        status: updated.status,
        score: updated.score,
        adminReview: updated.adminReview,
      }));
      setAdminMessage({
        text: "Reseña, nota, tier y estado guardados correctamente.",
        type: "success",
      });
      setTimeout(() => setAdminMessage(null), 4000);
    } catch (err: unknown) {
      setAdminMessage({
        text: err instanceof Error ? err.message : "Error al guardar los cambios.",
        type: "error",
      });
    } finally {
      setAdminSaving(false);
    }
  }

  async function handleDeleteRecommendation() {
    const confirmText = canModerate
      ? "¿Eliminar este anime del foro? Se borrará también todo su debate."
      : "¿Estás seguro de que deseas eliminar tu recomendación?";

    if (!window.confirm(confirmText)) return;
    setThreadError("");

    try {
      const res = await fetch(`/api/recommendations/${item.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const data = await res.json();
        setThreadError(data.error || "No se pudo eliminar la recomendación.");
        return;
      }

      router.push(forumHref);
      router.refresh();
    } catch {
      setThreadError("Error de conexión al intentar eliminar la recomendación.");
    }
  }

  async function handleAddComment(e: React.FormEvent) {
    e.preventDefault();
    if ((!newCommentBody.trim() && !newCommentGif) || commentSubmitting) return;

    setCommentSubmitting(true);
    setCommentError("");
    try {
      const res = await fetch(`/api/recommendations/${item.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: newCommentBody, gifUrl: newCommentGif?.url ?? null }),
      });

      if (res.ok) {
        const newComment = await res.json();
        setComments((prev) => [...prev, newComment]);
        setNewCommentBody("");
        setNewCommentGif(null);
      } else {
        const err = await res.json();
        setCommentError(err.error || "No pudimos publicar tu comentario.");
      }
    } catch {
      setCommentError("Error de conexión al publicar tu comentario.");
    } finally {
      setCommentSubmitting(false);
    }
  }

  const [reportingId, setReportingId] = useState<string | null>(null);

  function openReply(commentId: string) {
    setReplyingTo(commentId);
    setReplyBody("");
    setReplyGif(null);
    setReplyError("");
  }

  async function handleAddReply(e: React.FormEvent, parentId: string) {
    e.preventDefault();
    if ((!replyBody.trim() && !replyGif) || replySubmitting) return;

    setReplySubmitting(true);
    setReplyError("");
    try {
      const res = await fetch(`/api/recommendations/${item.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: replyBody, parentId, gifUrl: replyGif?.url ?? null }),
      });

      if (res.ok) {
        const newReply = await res.json();
        setComments((prev) => [...prev, newReply]);
        setReplyingTo(null);
        setReplyBody("");
        setReplyGif(null);
      } else {
        const err = await res.json();
        setReplyError(err.error || "No pudimos publicar tu respuesta.");
      }
    } catch {
      setReplyError("Error de conexión al publicar tu respuesta.");
    } finally {
      setReplySubmitting(false);
    }
  }

  async function handleDeleteComment(commentId: string) {
    const hasReplies = comments.some((c) => c.parentId === commentId);
    const message = hasReplies
      ? "¿Seguro que deseas eliminar este comentario? También se borrarán sus respuestas."
      : "¿Seguro que deseas eliminar este comentario?";
    if (!window.confirm(message)) return;
    setCommentError("");

    try {
      const res = await fetch(`/api/comments/${commentId}`, {
        method: "DELETE",
      });

      if (res.ok) {
        const removed = comments.find((c) => c.id === commentId);
        setComments((prev) => prev.filter((c) => c.id !== commentId && c.parentId !== commentId));
        // Borrar el comentario que justificaba un dislike también borra el dislike.
        if (removed?.isDislike) {
          setItem((prev) => ({
            ...prev,
            dislikesCount: Math.max(0, prev.dislikesCount - 1),
            hasDisliked: removed.authorId === currentUser.id ? false : prev.hasDisliked,
          }));
        }
      } else {
        const err = await res.json();
        setCommentError(err.error || "No se pudo eliminar el comentario.");
      }
    } catch {
      setCommentError("Error de conexión al eliminar el comentario.");
    }
  }

  const topLevelComments = comments.filter((c) => !c.parentId);
  const repliesByParent = new Map<string, CommentItem[]>();
  for (const c of comments) {
    if (!c.parentId) continue;
    const list = repliesByParent.get(c.parentId) ?? [];
    list.push(c);
    repliesByParent.set(c.parentId, list);
  }

  function submitOnEnter(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    // Enter envía, Shift+Enter hace salto de línea (como en Discord).
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      e.currentTarget.form?.requestSubmit();
    }
  }

  function renderComment(comment: CommentItem, isReply: boolean) {
    const isCommentAuthor = comment.authorId === currentUser.id;
    const canDelete = canModerate || (canParticipate && isCommentAuthor && !threadLocked);
    const threadId = comment.parentId ?? comment.id;
    const authorLabel = comment.author.name;

    return (
      <article className="group/msg relative flex gap-3 rounded-2xl px-3 py-2.5 transition-colors hover:bg-surface-subtle/70 sm:px-4">
        <Avatar label={authorLabel} size={isReply ? "sm" : "md"} className="mt-0.5" />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="font-bold text-fg">{authorLabel}</span>
            {comment.author.id === forum.id && (
              <span className="bg-brand rounded-md px-1.5 py-px text-[10px] font-bold tracking-wide text-primary-fg">
                DUEÑO
              </span>
            )}
            {comment.isDislike && (
              <span className="inline-flex items-center gap-1 rounded-md border border-danger-border bg-danger-soft px-1.5 py-px text-[10px] font-semibold text-danger">
                <ThumbsDownIcon className="h-3 w-3" />
                No le gustó
              </span>
            )}
            <time
              dateTime={new Date(comment.createdAt).toISOString()}
              title={new Date(comment.createdAt).toLocaleString("es-ES")}
              className="text-xs text-fg-subtle"
            >
              {formatRelative(comment.createdAt)}
            </time>
          </div>

          {comment.body && (
            <p className="mt-0.5 text-sm sm:text-[0.9375rem] leading-relaxed text-fg whitespace-pre-wrap break-words">
              {comment.body}
            </p>
          )}

          {comment.gifUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={comment.gifUrl}
              alt="GIF"
              loading="lazy"
              className="mt-2 max-h-64 max-w-full rounded-xl border border-border"
            />
          )}

          <div className="mt-1.5 flex items-center gap-1">
            {canParticipate && (
              <button
                type="button"
                onClick={() => openReply(threadId)}
                className="rounded-md px-2 py-0.5 text-xs font-semibold text-fg-muted hover:bg-surface hover:text-primary cursor-pointer focus-visible:outline-2 focus-visible:outline-ring"
              >
                Responder
              </button>
            )}
            {!isCommentAuthor && currentUser.role !== "ADMIN" && (
              <button
                type="button"
                aria-expanded={reportingId === comment.id}
                onClick={() => setReportingId(reportingId === comment.id ? null : comment.id)}
                className="rounded-md px-2 py-0.5 text-xs font-semibold text-fg-muted hover:bg-surface hover:text-danger cursor-pointer focus-visible:outline-2 focus-visible:outline-ring"
              >
                Reportar
              </button>
            )}
          </div>
          {reportingId === comment.id && <ReportForm commentId={comment.id} onClose={() => setReportingId(null)} />}
        </div>

        {canDelete && (
          <button
            type="button"
            onClick={() => handleDeleteComment(comment.id)}
            title="Eliminar comentario"
            aria-label="Eliminar comentario"
            className="absolute right-2 top-2 rounded-md p-1.5 text-fg-subtle opacity-100 transition-opacity hover:bg-danger-soft hover:text-danger focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-ring sm:opacity-0 sm:group-hover/msg:opacity-100"
          >
            <TrashIcon className="w-4 h-4" />
          </button>
        )}
      </article>
    );
  }

  const tierBadge = (
    <span
      style={getTierBadgeStyle(item.tier)}
      className={`inline-flex items-center px-3 py-1.5 rounded-md text-xs font-bold border ${getTierBadgeClass(item.tier)}`}
    >
      {item.tier ? `Tier ${item.tier}` : "Sin tier"}
    </span>
  );

  return (
    <div className="min-h-screen text-fg flex flex-col">
      {/* Header compartido con botón Volver al foro */}
      <SiteHeader user={currentUser} showBackToForum backHref={forumHref} />

      {/* Hero con fondo difuminado de la portada */}
      <section className="relative overflow-hidden">
        <div aria-hidden="true" className="absolute inset-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={item.imageUrl} alt="" className="decor-blur h-full w-full scale-125 object-cover opacity-40 blur-3xl [mask-image:linear-gradient(black_50%,transparent)]" />
          <div className="absolute inset-0 bg-gradient-to-b from-bg/30 via-bg/50 to-transparent" />
        </div>

        <div className="relative mx-auto grid w-full max-w-5xl gap-6 px-4 py-8 sm:px-6 sm:py-12 md:grid-cols-[240px_1fr] md:gap-10">
          <div className="mx-auto w-full max-w-[220px] space-y-3 md:max-w-none md:self-start">
            <div className="aspect-[2/3] overflow-hidden rounded-2xl border border-border bg-surface-subtle shadow-modal">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.imageUrl} alt={item.title} className="h-full w-full object-cover" />
            </div>

            {item.mal_id && (
              <a
                href={`https://myanimelist.net/anime/${item.mal_id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary w-full text-xs sm:text-sm"
              >
                <span>Ver en MyAnimeList</span>
                <ExternalLinkIcon className="w-4 h-4" />
              </a>
            )}
          </div>

          <div className="flex min-w-0 flex-col">
            <div className="flex flex-wrap items-center gap-2">
              {!canModerate && (
                <>
                  {tierBadge}
                  <span
                    className={`inline-flex items-center px-3 py-1.5 rounded-md text-xs font-semibold border ${getStatusBadgeClass(item.status)}`}
                  >
                    {statusLabels[item.status] ?? item.status}
                  </span>
                </>
              )}
              {canModerate && (
                <>
                  <select
                    aria-label={`Cambiar Tier de ${item.title}`}
                    value={item.tier ?? ""}
                    onChange={(e) =>
                      handleQuickUpdate({
                        tier: (e.target.value as "S" | "A" | "B" | "C" | "D" | "E") || null,
                      })
                    }
                    style={getTierBadgeStyle(item.tier)}
                    className={`px-3 py-1.5 rounded-md font-bold text-xs border cursor-pointer focus-visible:outline-2 focus-visible:outline-ring ${getTierBadgeClass(item.tier)}`}
                    title="Cambiar Tier"
                  >
                    <option value="">Sin tier</option>
                    <option value="S">Tier S</option>
                    <option value="A">Tier A</option>
                    <option value="B">Tier B</option>
                    <option value="C">Tier C</option>
                    <option value="D">Tier D</option>
                    <option value="E">Tier E</option>
                  </select>

                  <select
                    aria-label={`Cambiar estado de ${item.title}`}
                    value={item.status}
                    onChange={(e) => handleQuickUpdate({ status: e.target.value })}
                    className={`px-3 py-1.5 rounded-md font-semibold text-xs border cursor-pointer focus-visible:outline-2 focus-visible:outline-ring ${getStatusBadgeClass(item.status)}`}
                    title="Cambiar estado"
                  >
                    <option value="RECOMMENDED">Recomendación</option>
                    <option value="PENDING">Lo veré</option>
                    <option value="WATCHING">Viendo</option>
                    <option value="COMPLETED">Terminado</option>
                    <option value="DROPPED">Descartado</option>
                  </select>
                </>
              )}
              {item.score !== null && (
                <span className="inline-flex items-center rounded-md border border-border-strong bg-surface px-3 py-1.5 text-xs font-bold text-fg">
                  Nota {item.score}/10
                </span>
              )}
            </div>

            <h1 className="mt-4 text-3xl sm:text-5xl font-extrabold tracking-tight text-fg leading-[1.1]">
              {item.title}
            </h1>

            <div className="mt-3 flex items-center gap-2.5 text-sm text-fg-muted">
              <Avatar label={item.author.name} size="sm" />
              <p>
                {isOwnAnime ? "Agregado por" : "Recomendado por"}{" "}
                <span className="font-semibold text-fg">{item.author.name}</span>{" "}
                el {new Date(item.createdAt).toLocaleDateString("es-ES")}
              </p>
            </div>

            {item.rationale && (
              <div className="mt-5 max-w-2xl">
                <h2 className="text-sm font-bold text-primary">¿Por qué lo recomienda {item.author.name}?</h2>
                <p className="mt-1.5 whitespace-pre-wrap break-words text-base leading-relaxed text-fg">{item.rationale}</p>
              </div>
            )}

            {!canParticipate && (
              <p className="mt-6 text-sm font-semibold text-fg-muted">
                {item.votesCount} {item.votesCount === 1 ? "voto" : "votos"} · {item.dislikesCount} no me gusta
              </p>
            )}

            {canParticipate && (
            <div className="mt-6 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleToggleVote}
                className={`btn ${item.hasVoted ? "btn-primary" : "btn-secondary"}`}
                title={item.hasVoted ? "Quitar mi voto" : "Apoyar esta recomendación"}
              >
                <ThumbsUpIcon className="w-4 h-4" />
                <span>
                  {item.votesCount} {item.votesCount === 1 ? "voto" : "votos"}
                </span>
              </button>

              <button
                type="button"
                onClick={handleDislikeButton}
                aria-expanded={item.hasDisliked ? undefined : dislikeOpen}
                aria-controls={item.hasDisliked ? undefined : "dislike-form"}
                className={`btn ${
                  item.hasDisliked
                    ? "btn-secondary border-danger-border bg-danger-soft text-danger"
                    : "btn-secondary"
                }`}
                title={item.hasDisliked ? "Quitar mi \"No me gusta\" (tu comentario sigue publicado)" : "No me gusta (requiere un comentario)"}
              >
                <ThumbsDownIcon className="w-4 h-4" />
                <span>
                  {item.hasDisliked ? "Quitar No me gusta" : "No me gusta"}
                  <span className="ml-1.5 tabular-nums opacity-80">{item.dislikesCount}</span>
                </span>
              </button>

              {canDeleteRecommendation && (
                <button
                  type="button"
                  onClick={handleDeleteRecommendation}
                  title="Eliminar recomendación"
                  aria-label="Eliminar recomendación"
                  className="btn btn-danger px-3"
                >
                  <TrashIcon className="w-4 h-4" />
                </button>
              )}
            </div>
            )}
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {dislikeOpen && !item.hasDisliked && (
          <section id="dislike-form" aria-labelledby={`${dislikeTextareaId}-title`} className="card mb-6 p-5 sm:p-6">
            <h2 id={`${dislikeTextareaId}-title`} className="flex items-center gap-2 text-base font-extrabold text-fg">
              <ThumbsDownIcon className="h-4 w-4 text-danger" />
              No me gusta
            </h2>
            <p className="mt-1 text-sm text-fg-muted">
              Para marcar &quot;No me gusta&quot; tienes que explicar por qué. Tu comentario se publicará en el debate de este anime.
              {item.hasVoted && " Se quitará tu me gusta."}
            </p>

            <form onSubmit={handleSubmitDislike} className="form-stack mt-4">
              <div className="form-field">
                <label htmlFor={dislikeTextareaId} className="form-label">
                  ¿Por qué no te gusta? (obligatorio)
                </label>
                <textarea
                  id={dislikeTextareaId}
                  ref={dislikeTextareaRef}
                  rows={3}
                  required
                  minLength={DISLIKE_REASON_MIN}
                  maxLength={COMMENT_MAX}
                  aria-describedby={dislikeHintId}
                  aria-invalid={Boolean(dislikeError) || undefined}
                  value={dislikeBody}
                  onChange={(e) => setDislikeBody(e.target.value)}
                  placeholder="Cuenta qué no te convenció, sin spoilers..."
                  className="field resize-y"
                />
                <p
                  id={dislikeHintId}
                  className={`text-xs ${
                    dislikeBody.trim().length >= DISLIKE_REASON_MIN ? "text-fg-subtle" : "text-fg-muted"
                  }`}
                >
                  Mínimo {DISLIKE_REASON_MIN} caracteres · {dislikeBody.trim().length}/{COMMENT_MAX}
                  {dislikeBody.trim().length < DISLIKE_REASON_MIN &&
                    ` (faltan ${DISLIKE_REASON_MIN - dislikeBody.trim().length})`}
                </p>
              </div>

              {dislikeGif && <GifAttachment gif={dislikeGif} onRemove={() => setDislikeGif(null)} />}

              {dislikeError && (
                <div role="alert" className="form-error">
                  <span>{dislikeError}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2">
                <GifPicker onSelect={setDislikeGif} />
                <button
                  type="button"
                  onClick={() => {
                    setDislikeOpen(false);
                    setDislikeError("");
                  }}
                  className="btn btn-ghost min-h-9 text-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={dislikeSubmitting || dislikeBody.trim().length < DISLIKE_REASON_MIN}
                  className="btn btn-primary min-h-9 text-sm"
                >
                  {dislikeSubmitting ? "Publicando..." : "Publicar y marcar No me gusta"}
                </button>
              </div>
            </form>
          </section>
        )}

        {notice === "already_exists" && (
          <div role="status" className="form-notice mb-6 flex-col sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-bold text-fg">
                ¡Este anime ya estaba en el foro!
              </p>
              <p className="text-xs sm:text-sm text-fg-muted mt-0.5">
                Te trajimos directamente a su hilo para que puedas votar o dejar tu opinión.
              </p>
            </div>
          </div>
        )}

        {threadError && (
          <div role="alert" className="form-error mb-6 justify-between">
            <span>{threadError}</span>
            <button
              type="button"
              onClick={() => setThreadError("")}
              className="text-xs font-semibold underline"
            >
              Cerrar
            </button>
          </div>
        )}

        <div>

          {/* Reseña final */}
          {item.adminReview && (
            <article className="rounded-lg border-l-4 border-primary bg-surface text-fg">
              <div className="p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm sm:text-base font-extrabold text-fg">Reseña final</h2>
                  </div>
                  {item.tier && (
                    <span
                      style={getTierBadgeStyle(item.tier)}
                      className={`text-xs px-3 py-1 rounded-md border font-bold ${getTierBadgeClass(item.tier)}`}
                    >
                      Reseña final: Tier {item.tier}
                    </span>
                  )}
                </div>
                <blockquote className="mt-3 text-fg text-base leading-relaxed italic">
                  &quot;{item.adminReview}&quot;
                </blockquote>
              </div>
            </article>
          )}
        </div>

        {/* Panel de Reseña final y Moderación */}
        {canModerate && (
          <details className="card mt-5 group/admin">
            <summary className="flex cursor-pointer list-none items-center justify-between p-5 sm:p-6 text-base font-extrabold text-fg">
              Editar reseña, nota y estado
              <span className="text-xs font-semibold text-fg-subtle group-open/admin:hidden">Mostrar</span>
              <span className="hidden text-xs font-semibold text-fg-subtle group-open/admin:inline">Ocultar</span>
            </summary>

            <form onSubmit={handleAdminSave} className="form-stack border-t border-border p-5 sm:p-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="form-field">
                  <label htmlFor={adminTierId} className="form-label">
                    Asignar Tier
                  </label>
                  <select
                    id={adminTierId}
                    value={adminTier}
                    onChange={(e) => setAdminTier(e.target.value)}
                    className="field"
                  >
                    <option value="">Sin tier asignado</option>
                    <option value="S">Tier S (Obra maestra)</option>
                    <option value="A">Tier A (Excelente)</option>
                    <option value="B">Tier B (Muy bueno / Recomendable)</option>
                    <option value="C">Tier C (Entretenido / Cumple)</option>
                    <option value="D">Tier D (Regular)</option>
                    <option value="E">Tier E (Flojo)</option>
                  </select>
                </div>

                <div className="form-field">
                  <label htmlFor={adminStatusId} className="form-label">
                    Estado de visualización
                  </label>
                  <select
                    id={adminStatusId}
                    value={adminStatus}
                    onChange={(e) => setAdminStatus(e.target.value)}
                    className="field"
                  >
                    <option value="RECOMMENDED">Recomendación</option>
                    <option value="PENDING">Lo veré</option>
                    <option value="WATCHING">Viendo actualmente</option>
                    <option value="COMPLETED">Terminado</option>
                    <option value="DROPPED">Descartado</option>
                  </select>
                </div>

                <div className="form-field">
                  <label htmlFor={adminScoreId} className="form-label">
                    Nota
                  </label>
                  <ScoreSelect id={adminScoreId} value={adminScore} onChange={setAdminScore} />
                </div>
              </div>

              <div className="form-field">
                <label htmlFor={adminReviewId} className="form-label">
                  Reseña final
                </label>
                <textarea
                  id={adminReviewId}
                  rows={3}
                  required={reviewRequired}
                  value={adminReviewText}
                  onChange={(e) => setAdminReviewText(e.target.value)}
                  placeholder={
                    reviewRequired
                      ? "Escribe tu reseña final antes de marcar el anime como Terminado (obligatorio)..."
                      : "Comparte tu reseña final y conclusión sobre la serie..."
                  }
                  className="field resize-none"
                />
              </div>

              {adminMessage && (
                <div
                  role={adminMessage.type === "error" ? "alert" : "status"}
                  className={adminMessage.type === "error" ? "form-error" : "form-notice"}
                >
                  <span>{adminMessage.text}</span>
                </div>
              )}

              <div>
                <button type="submit" disabled={adminSaving} className="btn btn-primary">
                  {adminSaving ? "Guardando reseña final..." : "Guardar reseña final"}
                </button>
              </div>
            </form>
          </details>
        )}

        {/* Debate estilo chat */}
        <section className="card mt-8 overflow-visible">
          <div className="flex items-center justify-between border-b border-border px-5 py-4 sm:px-6">
            <h2 className="text-lg sm:text-xl font-extrabold text-fg tracking-tight">
              Opiniones de la comunidad ({comments.length})
            </h2>
            {canParticipate && (
              <span className="hidden text-xs text-fg-subtle sm:inline">Enter envía · Shift+Enter salto de línea</span>
            )}
          </div>

          {threadLocked && canParticipate && (
            <p className="border-b border-border bg-info-soft/60 px-5 py-2.5 text-xs text-info sm:px-6">
              Este anime está en &quot;{statusLabels[item.status] ?? item.status}&quot;: el debate quedó guardado y ya no se
              pueden borrar comentarios. Puedes seguir comentando.
            </p>
          )}

          {/* Lista de mensajes */}
          <div className="px-2 py-3 sm:px-3">
            {comments.length === 0 ? (
              <div className="p-8 sm:p-10 text-center">
                <p className="text-base font-bold text-fg">
                  {canParticipate ? "Aún no hay opiniones, ¡sé el primero!" : "Aún no hay opiniones."}
                </p>
                {canParticipate && (
                  <p className="mt-1 text-sm text-fg-muted">
                    Comparte qué te pareció este anime en el recuadro de abajo para abrir la conversación.
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-1">
                {topLevelComments.map((comment) => {
                  const replies = repliesByParent.get(comment.id) ?? [];

                  return (
                    <div key={comment.id}>
                      {renderComment(comment, false)}

                      {(replies.length > 0 || replyingTo === comment.id) && (
                        <div className="ml-8 space-y-1 border-l-2 border-border pl-2 sm:ml-12 sm:pl-3">
                          {replies.map((reply) => (
                            <div key={reply.id}>{renderComment(reply, true)}</div>
                          ))}

                          {replyingTo === comment.id && (
                            <form
                              onSubmit={(e) => handleAddReply(e, comment.id)}
                              className="space-y-2 px-3 py-2"
                            >
                              <label htmlFor={`reply-${comment.id}`} className="text-xs font-semibold text-fg-muted">
                                Responder a {comment.author.name}
                              </label>
                              {replyGif && <GifAttachment gif={replyGif} onRemove={() => setReplyGif(null)} />}
                              <div className="flex items-end gap-2 rounded-2xl border border-border-strong bg-surface p-1.5 focus-within:border-primary">
                                <textarea
                                  id={`reply-${comment.id}`}
                                  autoFocus
                                  rows={1}
                                  maxLength={COMMENT_MAX}
                                  value={replyBody}
                                  onChange={(e) => setReplyBody(e.target.value)}
                                  onKeyDown={submitOnEnter}
                                  placeholder="Escribe tu respuesta..."
                                  className="max-h-40 min-h-9 min-w-0 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm text-fg placeholder:text-fg-subtle outline-none [field-sizing:content]"
                                />
                                <GifPicker onSelect={setReplyGif} />
                              </div>

                              {replyError && (
                                <div role="alert" className="form-error">
                                  <span>{replyError}</span>
                                </div>
                              )}

                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setReplyingTo(null)}
                                  className="btn btn-ghost min-h-9 text-sm"
                                >
                                  Cancelar
                                </button>
                                <button
                                  type="submit"
                                  disabled={replySubmitting || (!replyBody.trim() && !replyGif)}
                                  className="btn btn-primary min-h-9 text-sm"
                                >
                                  {replySubmitting ? "Enviando..." : "Enviar respuesta"}
                                </button>
                              </div>
                            </form>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {!canParticipate && (
            <p className="border-t border-border px-5 py-4 text-sm text-fg-muted sm:px-6">
              Este foro es público: puedes leerlo, pero solo comentan y votan las personas que invitó {forum.name}.
            </p>
          )}

          {/* Compositor al final, como en un chat */}
          {canParticipate && (
          <form onSubmit={handleAddComment} className="border-t border-border p-3 sm:p-4">
            <label htmlFor={commentTextareaId} className="sr-only">
              Suma tu opinión a la conversación
            </label>
            {newCommentGif && (
              <div className="mb-2 px-1">
                <GifAttachment gif={newCommentGif} onRemove={() => setNewCommentGif(null)} />
              </div>
            )}
            <div className="flex flex-wrap items-end gap-2 rounded-2xl border border-border-strong bg-surface p-2 transition-colors focus-within:border-primary focus-within:shadow-[0_0_0_3px_color-mix(in_srgb,var(--ring)_25%,transparent)]">
              <Avatar label={currentUser.name || currentUser.email || "?"} size="sm" className="mb-1 ml-1 hidden sm:inline-flex" />
              <textarea
                id={commentTextareaId}
                rows={1}
                maxLength={COMMENT_MAX}
                value={newCommentBody}
                onChange={(e) => setNewCommentBody(e.target.value)}
                onKeyDown={submitOnEnter}
                placeholder="Comparte qué te pareció este anime, sin spoilers..."
                className="max-h-48 min-h-10 min-w-0 flex-1 basis-48 resize-none bg-transparent px-2 py-2 text-sm sm:text-base text-fg placeholder:text-fg-subtle outline-none [field-sizing:content]"
              />
              <div className="ml-auto flex items-center gap-2">
                <GifPicker onSelect={setNewCommentGif} />
                <button
                  type="submit"
                  disabled={commentSubmitting || (!newCommentBody.trim() && !newCommentGif)}
                  className="btn btn-primary min-h-9 px-4 text-sm"
                >
                  {commentSubmitting ? "Publicando..." : "Publicar opinión"}
                </button>
              </div>
            </div>

            {commentError && (
              <div role="alert" className="form-error mt-2">
                <span>{commentError}</span>
              </div>
            )}
          </form>
          )}
        </section>
      </main>

      {/* Footer compartido */}
      <SiteFooter />
    </div>
  );
}
